package com.chatboard.dto;

public class AuthResponseDTO {

    private String token;
    private String tokenType;
    private String username;

    public AuthResponseDTO() {
    }

    public AuthResponseDTO(
            String token,
            String tokenType,
            String username) {

        this.token = token;
        this.tokenType = tokenType;
        this.username = username;
    }

    public String getToken() {
        return token;
    }

    public void setToken(String token) {
        this.token = token;
    }

    public String getTokenType() {
        return tokenType;
    }

    public void setTokenType(String tokenType) {
        this.tokenType = tokenType;
    }

    public String getUsername() {
        return username;
    }

    public void setUsername(String username) {
        this.username = username;
    }
}
