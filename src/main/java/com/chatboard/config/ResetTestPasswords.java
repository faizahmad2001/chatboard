package com.chatboard.config;

import com.chatboard.entity.User;
import com.chatboard.repository.UserRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.context.annotation.Profile;

import java.util.List;
@Profile("dev")
@Component
public class ResetTestPasswords implements CommandLineRunner {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public ResetTestPasswords(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    public void run(String... args) {

        List<String> usernames = List.of(
                "FaizUpdated",
                "Rahul",
                "Amit",
                "Priya"
        );

        for (String username : usernames) {

            User user = userRepository.findByUsername(username)
                    .orElse(null);

            if (user != null) {
                user.setPassword(
                        passwordEncoder.encode("Chatboard@123")
                );

                userRepository.save(user);

                System.out.println(
                        "Password reset successful: " + username
                );
            } else {
                System.out.println(
                        "User not found: " + username
                );
            }
        }
    }
}