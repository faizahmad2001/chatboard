Chatboard Application

A real-time chat application built using Java Spring Boot, MySQL, HTML, CSS and JavaScript.

Features

- User Registration and Login
- JWT Authentication
- Real-time messaging using WebSocket
- One-to-one chat
- Message history stored in MySQL
- Online and Offline user status
- Message delivery and read status
- Delete message for Me
- Delete message for Everyone
- Responsive chat interface

Technology Stack

Backend

- Java 21
- Spring Boot
- Spring Security
- Spring Data JPA
- REST APIs
- WebSocket
- JWT Authentication

Frontend

- HTML5
- CSS3
- JavaScript

Database

- MySQL 8

Tools

- IntelliJ IDEA
- Maven
- Postman

Project Setup

1. Clone or download this repository.
2. Open the project in IntelliJ IDEA.
3. Create a MySQL database named "chatboard_db".
4. Configure database credentials and JWT secret using environment variables.
5. Run "ChatboardApplication.java".
6. Open your browser and visit:

"http://localhost:8080"

Test Accounts

For local development testing, the project includes test accounts configured by "ResetTestPasswords".

Do not use test credentials in production.

Security Notes

- Never upload database passwords or JWT secrets to GitHub.
- Configure production secrets using environment variables.
- Use a strong, unique JWT secret in production.
- Disable development-only test password reset functionality in production.

Author

Faiz Ahmad

Project

Chatboard – Real-Time Chat Application