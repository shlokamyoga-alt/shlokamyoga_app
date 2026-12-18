CREATE TABLE `student_code_vault` (
	`pass` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`account` text NOT NULL,
	`ciphertext` text NOT NULL
);
