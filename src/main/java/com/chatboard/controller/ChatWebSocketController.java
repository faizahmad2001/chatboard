package com.chatboard.controller;

import com.chatboard.dto.ChatMessageResponseDTO;
import com.chatboard.entity.User;
import com.chatboard.repository.UserRepository;
import com.chatboard.service.ChatMessageService;

import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Controller;

import java.security.Principal;

@Controller
public class ChatWebSocketController {

    private final SimpMessagingTemplate messagingTemplate;
    private final ChatMessageService chatMessageService;
    private final UserRepository userRepository;

    public ChatWebSocketController(
            SimpMessagingTemplate messagingTemplate,
            ChatMessageService chatMessageService,
            UserRepository userRepository) {

        this.messagingTemplate = messagingTemplate;
        this.chatMessageService = chatMessageService;
        this.userRepository = userRepository;
    }

    @MessageMapping("/chat.send")
    public void sendMessage(
            ChatWebSocketRequest request,
            Principal principal) {

        if (principal == null) {
            throw new IllegalStateException(
                    "User is not authenticated");
        }

        if (request == null ||
                request.receiverId() == null ||
                request.content() == null ||
                request.content().isBlank()) {

            throw new IllegalArgumentException(
                    "Invalid message request");
        }

        String senderUsername = principal.getName();

        // Find receiver
        User receiver = userRepository.findById(
                request.receiverId()
        ).orElseThrow(() ->
                new IllegalArgumentException(
                        "Receiver not found"));

        // Save message using existing service
        ChatMessageResponseDTO savedMessage =
                chatMessageService.sendMessageFromWebSocket(
                        senderUsername,
                        request.receiverId(),
                        request.content()
                );

        // Send saved message to receiver
        messagingTemplate.convertAndSendToUser(
                receiver.getUsername(),
                "/queue/messages",
                savedMessage
        );


        // Send saved message confirmation to sender
        messagingTemplate.convertAndSendToUser(
                senderUsername,
                "/queue/messages",
                savedMessage
        );
    }
    public record ChatWebSocketRequest(
            Long receiverId,
            String content
    ) {}
}