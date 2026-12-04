package com.chatboard.controller;

import com.chatboard.dto.ChatMessageRequestDTO;
import com.chatboard.dto.ChatMessageResponseDTO;
import com.chatboard.entity.User;
import com.chatboard.repository.UserRepository;
import com.chatboard.service.ChatMessageService;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/messages")
public class ChatMessageController {

    private final ChatMessageService chatMessageService;
    private final SimpMessagingTemplate messagingTemplate;
    private final UserRepository userRepository;

    public ChatMessageController(
            ChatMessageService chatMessageService,
            SimpMessagingTemplate messagingTemplate,
            UserRepository userRepository) {

        this.chatMessageService = chatMessageService;
        this.messagingTemplate = messagingTemplate;
        this.userRepository = userRepository;
    }

    // 1. Send Message
    @PostMapping("/send")
    public ResponseEntity<ChatMessageResponseDTO> sendMessage(
            @Valid @RequestBody ChatMessageRequestDTO request) {

        ChatMessageResponseDTO response =
                chatMessageService.sendMessage(
                        request.getReceiverId(),
                        request.getContent()
                );

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(response);
    }

    // 2. Get Chat History
    @GetMapping("/{contactId}")
    public ResponseEntity<List<ChatMessageResponseDTO>> getChatHistory(
            @PathVariable Long contactId) {

        return ResponseEntity.ok(
                chatMessageService.getChatHistory(contactId)
        );
    }

    // 3. Mark Messages as Read
    @PutMapping("/{contactId}/read")
    public ResponseEntity<String> markMessagesAsRead(
            @PathVariable Long contactId) {

        chatMessageService.markMessagesAsRead(contactId);

        return ResponseEntity.ok(
                "Messages marked as read successfully"
        );
    }

    // 4. Delete Message for Everyone
    @DeleteMapping("/{messageId}")
    public ResponseEntity<ChatMessageResponseDTO> deleteMessage(
            @PathVariable Long messageId) {

        ChatMessageResponseDTO deletedMessage =
                chatMessageService.deleteMessage(messageId);

        User receiver = userRepository.findById(
                deletedMessage.getReceiverId()
        ).orElseThrow();

        Map<String, Object> event = Map.of(
                "type", "MESSAGE_DELETED",
                "messageId", deletedMessage.getId(),
                "senderId", deletedMessage.getSenderId(),
                "receiverId", deletedMessage.getReceiverId(),
                "deleteType", "EVERYONE"
        );

        messagingTemplate.convertAndSendToUser(
                receiver.getUsername(),
                "/queue/deletions",
                event
        );

        messagingTemplate.convertAndSendToUser(
                deletedMessage.getSenderUsername(),
                "/queue/deletions",
                event
        );

        return ResponseEntity.ok(deletedMessage);
    }

    // 5. Delete Message for Me
    @DeleteMapping("/{messageId}/me")
    public ResponseEntity<Void> deleteMessageForMe(
            @PathVariable Long messageId) {

        chatMessageService.deleteMessageForMe(messageId);

        return ResponseEntity.noContent().build();
    }

    // 6. Mark Messages as Delivered
    @PutMapping("/{contactId}/delivered")
    public ResponseEntity<String> markMessagesAsDelivered(
            @PathVariable Long contactId) {

        chatMessageService.markMessagesAsDelivered(contactId);

        return ResponseEntity.ok(
                "Messages marked as delivered successfully"
        );
    }
}