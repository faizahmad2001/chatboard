package com.chatboard.service;

import com.chatboard.entity.User;
import com.chatboard.repository.UserRepository;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

@Service
public class PresenceService {

    private final UserRepository userRepository;

    public PresenceService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    private User getCurrentUser() {
        String username = SecurityContextHolder
                .getContext()
                .getAuthentication()
                .getName();

        return userRepository.findByUsername(username)
                .orElseThrow(() ->
                        new IllegalStateException("User not found"));
    }

    // Keep user Online
    @Transactional
    public void heartbeat() {
        User user = getCurrentUser();
        user.setOnline(true);
        user.setLastSeen(LocalDateTime.now());
    }

    // Mark user Offline during logout
    @Transactional
    public void markOffline() {
        User user = getCurrentUser();
        user.setOnline(false);
        user.setLastSeen(LocalDateTime.now());
    }

    // Automatically mark inactive users Offline
    @Scheduled(fixedRate = 15000)
    @Transactional
    public void markInactiveUsersOffline() {

        LocalDateTime cutoff =
                LocalDateTime.now().minusSeconds(45);

        LocalDateTime now = LocalDateTime.now();

        List<User> users = userRepository.findAll();

        for (User user : users) {
            if (user.isOnline() &&
                    (user.getLastSeen() == null ||
                            user.getLastSeen().isBefore(cutoff))) {

                user.setOnline(false);
                user.setLastSeen(now);
            }
        }
    }
}