package com.chatboard.controller;

import com.chatboard.service.PresenceService;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/presence")
public class PresenceController {

    private final PresenceService presenceService;

    public PresenceController(PresenceService presenceService) {
        this.presenceService = presenceService;
    }

    // Heartbeat API
    @PostMapping("/heartbeat")
    public ResponseEntity<String> heartbeat() {
        presenceService.heartbeat();

        return ResponseEntity.ok("User is online");
    }

    // Logout API
    @PostMapping("/logout")
    public ResponseEntity<String> logout() {
        presenceService.markOffline();

        return ResponseEntity.ok("User is offline");
    }
}
