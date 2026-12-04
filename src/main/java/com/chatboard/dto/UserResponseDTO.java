package com.chatboard.dto;

import java.time.LocalDateTime;

public class UserResponseDTO {

    private Long id;
    private String username;
    private String email;
    private boolean isOnline;
    private LocalDateTime lastSeen;

    public UserResponseDTO() {
    }

    public UserResponseDTO(
            Long id,
            String username,
            String email,
            boolean isOnline,
            LocalDateTime lastSeen) {

        this.id = id;
        this.username = username;
        this.email = email;
        this.isOnline = isOnline;
        this.lastSeen = lastSeen;
    }

    // ID
    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    // Username
    public String getUsername() {
        return username;
    }

    public void setUsername(String username) {
        this.username = username;
    }

    // Email
    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        this.email = email;
    }

    // Online Status
    public boolean isOnline() {
        return isOnline;
    }

    public void setOnline(boolean online) {
        isOnline = online;
    }

    // Last Seen
    public LocalDateTime getLastSeen() {
        return lastSeen;
    }

    public void setLastSeen(LocalDateTime lastSeen) {
        this.lastSeen = lastSeen;
    }
}