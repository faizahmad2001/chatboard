package com.chatboard.service;

import com.chatboard.dto.UserRequestDTO;
import com.chatboard.dto.UserUpdateRequestDTO;
import com.chatboard.dto.UserResponseDTO;
import com.chatboard.entity.User;
import com.chatboard.repository.UserRepository;
import com.chatboard.exception.ResourceNotFoundException;

import org.springframework.stereotype.Service;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class UserService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public UserService(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder) {

        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    // Get authenticated username
    private String getCurrentUsername() {

        return SecurityContextHolder.getContext()
                .getAuthentication()
                .getName();
    }

    // Check user ownership
    private void verifyOwnership(User user) {

        if (!user.getUsername().equals(getCurrentUsername())) {
            throw new AccessDeniedException(
                    "You are not authorized to modify this user");
        }
    }

    // Convert User Entity to Response DTO
    private UserResponseDTO convertToDTO(User user) {
        return new UserResponseDTO(
                user.getId(),
                user.getUsername(),
                user.getEmail(),
                user.isOnline(),
                user.getLastSeen()
        );
    }

    // Register User
    @Transactional
    public UserResponseDTO saveUser(UserRequestDTO userDTO) {

        if (userRepository.existsByUsername(userDTO.getUsername())) {
            throw new IllegalArgumentException(
                    "Username already exists");
        }

        if (userRepository.existsByEmail(userDTO.getEmail())) {
            throw new IllegalArgumentException(
                    "Email already exists");
        }

        User user = new User();

        user.setUsername(userDTO.getUsername().trim());
        user.setEmail(userDTO.getEmail().trim().toLowerCase());
        user.setPassword(
                passwordEncoder.encode(userDTO.getPassword())
        );

        User savedUser = userRepository.save(user);

        return convertToDTO(savedUser);
    }

    // Get All Users
    @Transactional(readOnly = true)
    public List<UserResponseDTO> getAllUsers() {

        return userRepository.findAll()
                .stream()
                .map(this::convertToDTO)
                .toList();
    }

    // Get User By ID
    @Transactional(readOnly = true)
    public UserResponseDTO getUserById(Long id) {

        User user = userRepository.findById(id)
                .orElseThrow(() ->
                        new ResourceNotFoundException(
                                "User not found with id: " + id
                        )
                );

        return convertToDTO(user);
    }

    // Update User Profile
    @Transactional
    public UserResponseDTO updateUser(
            Long id,
            UserUpdateRequestDTO userDTO) {

        User user = userRepository.findById(id)
                .orElseThrow(() ->
                        new ResourceNotFoundException(
                                "User not found with id: " + id
                        )
                );

        verifyOwnership(user);

        String username = userDTO.getUsername().trim();
        String email = userDTO.getEmail().trim().toLowerCase();

        if (userRepository.existsByUsernameAndIdNot(username, id)) {
            throw new IllegalArgumentException(
                    "Username already exists");
        }

        if (userRepository.existsByEmailAndIdNot(email, id)) {
            throw new IllegalArgumentException(
                    "Email already exists");
        }

        user.setUsername(username);
        user.setEmail(email);

        User updatedUser = userRepository.save(user);

        return convertToDTO(updatedUser);
    }

    // Delete User
    @Transactional
    public void deleteUser(Long id) {

        User user = userRepository.findById(id)
                .orElseThrow(() ->
                        new ResourceNotFoundException(
                                "User not found with id: " + id
                        )
                );

        verifyOwnership(user);

        userRepository.delete(user);
    }
}