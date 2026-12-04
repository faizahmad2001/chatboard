package com.chatboard.controller;

import com.chatboard.dto.AuthResponseDTO;
import com.chatboard.service.AuthService;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;

    // Constructor Injection
    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    // Login API
    @PostMapping("/login")
    public ResponseEntity<AuthResponseDTO> login(
            @RequestParam String username,
            @RequestParam String password) {

        AuthResponseDTO response =
                authService.loginUser(username, password);

        return ResponseEntity.ok(response);
    }
}