package com.chatboard.repository;

import com.chatboard.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {

    // Find user by username
    Optional<User> findByUsername(String username);

    // Find user by email
    Optional<User> findByEmail(String email);

    // Check duplicate username during registration
    boolean existsByUsername(String username);

    // Check duplicate email during registration
    boolean existsByEmail(String email);

    // Check duplicate username during profile update
    boolean existsByUsernameAndIdNot(String username, Long id);

    // Check duplicate email during profile update
    boolean existsByEmailAndIdNot(String email, Long id);
}