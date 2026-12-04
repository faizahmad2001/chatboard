package com.chatboard;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class ChatController {

    @GetMapping("/api/chat")
    public String testChat() {
        return "Chatboard API is working!";
    }
}