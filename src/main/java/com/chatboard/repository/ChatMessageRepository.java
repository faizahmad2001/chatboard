package com.chatboard.repository;

import com.chatboard.entity.ChatMessage;
import com.chatboard.entity.User;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface ChatMessageRepository
        extends JpaRepository<ChatMessage, Long> {

    // Get complete conversation between two users
    @Query("""
        SELECT m
        FROM ChatMessage m
        WHERE
            (m.sender.id = :userId AND m.receiver.id = :contactId)
            OR
            (m.sender.id = :contactId AND m.receiver.id = :userId)
        ORDER BY m.sentAt ASC
        """)
    List<ChatMessage> findConversation(
            @Param("userId") Long userId,
            @Param("contactId") Long contactId
    );

    // Get messages sent by one user to another
    List<ChatMessage> findBySenderAndReceiver(
            User sender,
            User receiver
    );

    // Get messages received from another user
    List<ChatMessage> findByReceiverAndSender(
            User receiver,
            User sender
    );

}