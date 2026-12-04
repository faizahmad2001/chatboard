package com.chatboard.repository;

import com.chatboard.entity.ChatMessage;
import com.chatboard.entity.MessageDeletion;
import com.chatboard.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface MessageDeletionRepository
        extends JpaRepository<MessageDeletion, Long> {

    boolean existsByMessageAndUser(
            ChatMessage message,
            User user
    );

    Optional<MessageDeletion> findByMessageAndUser(
            ChatMessage message,
            User user
    );

    List<MessageDeletion> findByUser(User user);
}