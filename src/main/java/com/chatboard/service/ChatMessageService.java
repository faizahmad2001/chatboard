package com.chatboard.service;

import com.chatboard.dto.ChatMessageResponseDTO;
import com.chatboard.entity.ChatMessage;
import com.chatboard.entity.MessageDeletion;
import com.chatboard.entity.User;
import com.chatboard.exception.ResourceNotFoundException;
import com.chatboard.repository.ChatMessageRepository;
import com.chatboard.repository.MessageDeletionRepository;
import com.chatboard.repository.UserRepository;

import java.time.LocalDateTime;
import java.util.List;

import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ChatMessageService {

    private final ChatMessageRepository chatMessageRepository;
    private final MessageDeletionRepository messageDeletionRepository;
    private final UserRepository userRepository;

    public ChatMessageService(
            ChatMessageRepository chatMessageRepository,
            MessageDeletionRepository messageDeletionRepository,
            UserRepository userRepository) {

        this.chatMessageRepository = chatMessageRepository;
        this.messageDeletionRepository = messageDeletionRepository;
        this.userRepository = userRepository;
    }

    private User getCurrentUser() {

        Authentication authentication =
                SecurityContextHolder.getContext().getAuthentication();

        if (authentication == null ||
                !authentication.isAuthenticated() ||
                "anonymousUser".equals(authentication.getPrincipal())) {

            throw new AccessDeniedException("Authentication required");
        }

        return userRepository.findByUsername(authentication.getName())
                .orElseThrow(() ->
                        new ResourceNotFoundException(
                                "Authenticated user not found"));
    }

    private User getContact(Long contactId) {

        return userRepository.findById(contactId)
                .orElseThrow(() ->
                        new ResourceNotFoundException(
                                "Contact not found with id: " + contactId));
    }

    private ChatMessageResponseDTO convertToDTO(ChatMessage message) {

        ChatMessageResponseDTO dto = new ChatMessageResponseDTO(
                message.getId(),
                message.getSender().getId(),
                message.getSender().getUsername(),
                message.getReceiver().getId(),
                message.getContent(),
                message.getSentAt(),
                message.isDelivered(),
                message.isRead()
        );

        dto.setDeleted(message.isDeleted());

        return dto;
    }

    // Send Message
    @Transactional
    public ChatMessageResponseDTO sendMessage(
            Long receiverId,
            String content) {

        User sender = getCurrentUser();
        User receiver = getContact(receiverId);

        validateMessage(sender, receiver, content);

        ChatMessage message = new ChatMessage();
        message.setSender(sender);
        message.setReceiver(receiver);
        message.setContent(content.trim());

        return convertToDTO(chatMessageRepository.save(message));
    }

    // Send message through WebSocket
    @Transactional
    public ChatMessageResponseDTO sendMessageFromWebSocket(
            String senderUsername,
            Long receiverId,
            String content) {

        User sender = userRepository.findByUsername(senderUsername)
                .orElseThrow(() ->
                        new ResourceNotFoundException("Sender not found"));

        User receiver = getContact(receiverId);

        validateMessage(sender, receiver, content);

        ChatMessage message = new ChatMessage();
        message.setSender(sender);
        message.setReceiver(receiver);
        message.setContent(content.trim());

        return convertToDTO(chatMessageRepository.save(message));
    }

    private void validateMessage(
            User sender,
            User receiver,
            String content) {

        if (sender.getId().equals(receiver.getId())) {
            throw new IllegalArgumentException(
                    "You cannot send a message to yourself");
        }

        if (content == null || content.isBlank()) {
            throw new IllegalArgumentException(
                    "Message content cannot be empty");
        }

        if (content.length() > 5000) {
            throw new IllegalArgumentException(
                    "Message cannot exceed 5000 characters");
        }
    }

    // Get Chat History - exclude messages deleted for current user
    @Transactional(readOnly = true)
    public List<ChatMessageResponseDTO> getChatHistory(Long contactId) {

        User currentUser = getCurrentUser();
        User contact = getContact(contactId);
        return chatMessageRepository.findConversation(
                        currentUser.getId(),
                        contact.getId())
                .stream()
                .filter(message ->
                        !messageDeletionRepository
                                .existsByMessageAndUser(message, currentUser))
                .map(this::convertToDTO)
                .toList();

    }

    // Mark Incoming Messages as Delivered
    @Transactional
    public void markMessagesAsDelivered(Long contactId) {

        User currentUser = getCurrentUser();
        User contact = getContact(contactId);

        List<ChatMessage> messages =
                chatMessageRepository.findBySenderAndReceiver(
                        contact, currentUser);

        for (ChatMessage message : messages) {
            if (!message.isDeleted()) {
                message.setDelivered(true);
            }
        }

        chatMessageRepository.saveAll(messages);
    }

    // Mark Incoming Messages as Read
    @Transactional
    public void markMessagesAsRead(Long contactId) {

        User currentUser = getCurrentUser();
        User contact = getContact(contactId);

        List<ChatMessage> messages =
                chatMessageRepository.findBySenderAndReceiver(
                        contact, currentUser);

        messages.stream()
                .filter(message -> !message.isDeleted())
                .forEach(message -> message.setRead(true));

        chatMessageRepository.saveAll(messages);
    }

    // Delete for Everyone - only sender can do this
    @Transactional
    public ChatMessageResponseDTO deleteMessage(Long messageId) {

        User currentUser = getCurrentUser();

        ChatMessage message = chatMessageRepository.findById(messageId)
                .orElseThrow(() ->
                        new ResourceNotFoundException(
                                "Message not found with id: " + messageId));

        if (!message.getSender().getId().equals(currentUser.getId())) {
            throw new AccessDeniedException(
                    "You can only delete your own messages for everyone");
        }

        if (!message.isDeleted()) {
            message.setDeleted(true);
            message.setDeletedAt(LocalDateTime.now());
            message.setContent("");
            chatMessageRepository.save(message);
        }

        return convertToDTO(message);
    }

    // Delete for Me - hide message only from current user's chat
    @Transactional
    public void deleteMessageForMe(Long messageId) {

        User currentUser = getCurrentUser();

        ChatMessage message = chatMessageRepository.findById(messageId)
                .orElseThrow(() ->
                        new ResourceNotFoundException(
                                "Message not found with id: " + messageId));

        boolean isParticipant =
                message.getSender().getId().equals(currentUser.getId()) ||
                        message.getReceiver().getId().equals(currentUser.getId());

        if (!isParticipant) {
            throw new AccessDeniedException(
                    "You cannot delete this message");
        }

        if (message.isDeleted()) {
            return;
        }

        boolean alreadyDeleted =
                messageDeletionRepository
                        .existsByMessageAndUser(message, currentUser);

        if (!alreadyDeleted) {
            MessageDeletion deletion = new MessageDeletion();
            deletion.setMessage(message);
            deletion.setUser(currentUser);

            messageDeletionRepository.save(deletion);
        }
    }
}