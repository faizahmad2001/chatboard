package com.chatboard.dto;

import java.time.LocalDateTime;

public class ChatMessageResponseDTO {

    private Long id;
    private Long senderId;
    private String senderUsername;
    private Long receiverId;
    private String content;
    private LocalDateTime sentAt;
    private boolean delivered;
    private boolean read;
    private boolean deleted;

    public ChatMessageResponseDTO() {
    }

    public ChatMessageResponseDTO(
            Long id,
            Long senderId,
            String senderUsername,
            Long receiverId,
            String content,
            LocalDateTime sentAt,
            boolean delivered,
            boolean read) {

        this.id = id;
        this.senderId = senderId;
        this.senderUsername = senderUsername;
        this.receiverId = receiverId;
        this.content = content;
        this.sentAt = sentAt;
        this.delivered = delivered;
        this.read = read;
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public Long getSenderId() {
        return senderId;
    }

    public void setSenderId(Long senderId) {
        this.senderId = senderId;
    }

    public String getSenderUsername() {
        return senderUsername;
    }

    public void setSenderUsername(String senderUsername) {
        this.senderUsername = senderUsername;
    }

    public Long getReceiverId() {
        return receiverId;
    }

    public void setReceiverId(Long receiverId) {
        this.receiverId = receiverId;
    }

    public String getContent() {
        return content;
    }

    public void setContent(String content) {
        this.content = content;
    }

    public LocalDateTime getSentAt() {
        return sentAt;
    }

    public void setSentAt(LocalDateTime sentAt) {
        this.sentAt = sentAt;
    }

    public boolean isDelivered() {
        return delivered;
    }

    public void setDelivered(boolean delivered) {
        this.delivered = delivered;
    }

    public boolean isRead() {
        return read;
    }

    public void setRead(boolean read) {
        this.read = read;
    }

    public boolean isDeleted() {
        return deleted;
    }

    public void setDeleted(boolean deleted) {
        this.deleted = deleted;
    }
}
