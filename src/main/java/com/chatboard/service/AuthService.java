package com.chatboard.service;

import com.chatboard.dto.AuthResponseDTO;
import com.chatboard.entity.User;
import com.chatboard.repository.UserRepository;

import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public AuthService(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService) {

        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    // Login User
    @Transactional
    public AuthResponseDTO loginUser(
            String username,
            String password) {

        User user = userRepository.findByUsername(username)
                .orElseThrow(() ->
                        new BadCredentialsException(
                                "Invalid username or password"
                        )
                );

        if (!passwordEncoder.matches(
                password,
                user.getPassword())) {

            throw new BadCredentialsException(
                    "Invalid username or password"
            );
        }

        // Mark user as Online
        user.setOnline(true);
        user.setLastSeen(LocalDateTime.now());

        userRepository.save(user);

        // Generate JWT Token
        String token = jwtService.generateToken(
                user.getUsername()
        );

        return new AuthResponseDTO(
                token,
                "Bearer",
                user.getUsername()
        );
    }
}