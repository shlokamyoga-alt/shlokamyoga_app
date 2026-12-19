CREATE TABLE IF NOT EXISTS `att_config` (
  `owner` VARCHAR(128) NOT NULL,
  `data` LONGTEXT NOT NULL,
  `since` LONGTEXT NOT NULL,
  PRIMARY KEY (`owner`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS `att_holidays` (
  `owner` VARCHAR(128) NOT NULL,
  `day` VARCHAR(128) NOT NULL,
  `batch` VARCHAR(128) NOT NULL,
  `reason` LONGTEXT NOT NULL,
  PRIMARY KEY (`owner`, `day`, `batch`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS `att_sessions` (
  `id` VARCHAR(128) NOT NULL,
  `owner` LONGTEXT NOT NULL,
  `batch` LONGTEXT NOT NULL,
  `day` LONGTEXT NOT NULL,
  `data` LONGTEXT NOT NULL,
  `updated` LONGTEXT NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS `contact_keys` (
  `key` VARCHAR(128) NOT NULL,
  `owner` LONGTEXT NOT NULL,
  `record` LONGTEXT NOT NULL,
  PRIMARY KEY (`key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS `deleted_batches` (
  `id` VARCHAR(128) NOT NULL,
  `owner` LONGTEXT NOT NULL,
  `created` LONGTEXT NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS `deleted_students` (
  `id` VARCHAR(128) NOT NULL,
  `owner` LONGTEXT NOT NULL,
  `created` LONGTEXT NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS `deliveries` (
  `id` VARCHAR(128) NOT NULL,
  `owner` LONGTEXT NOT NULL,
  `student` LONGTEXT NOT NULL,
  `channel` LONGTEXT NOT NULL,
  `status` LONGTEXT NOT NULL,
  `created` LONGTEXT NOT NULL,
  `provider_id` LONGTEXT,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS `demo_bookings` (
  `id` VARCHAR(128) NOT NULL,
  `owner` LONGTEXT NOT NULL,
  `account` LONGTEXT NOT NULL,
  `data` LONGTEXT NOT NULL,
  `created` LONGTEXT NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS `diet_files` (
  `id` VARCHAR(128) NOT NULL,
  `owner` LONGTEXT NOT NULL,
  `product` LONGTEXT NOT NULL,
  `data` LONGTEXT NOT NULL,
  `key` LONGTEXT NOT NULL,
  `created` LONGTEXT NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS `diet_grants` (
  `id` VARCHAR(128) NOT NULL,
  `owner` LONGTEXT NOT NULL,
  `account` LONGTEXT NOT NULL,
  `product` LONGTEXT NOT NULL,
  `data` LONGTEXT NOT NULL,
  `starts` BIGINT NOT NULL,
  `expires` BIGINT NOT NULL,
  `revoked` BIGINT NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS `diet_products` (
  `id` VARCHAR(128) NOT NULL,
  `owner` LONGTEXT NOT NULL,
  `data` LONGTEXT NOT NULL,
  `updated` LONGTEXT NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS `enrollment_limits` (
  `id` VARCHAR(128) NOT NULL,
  `hits` BIGINT NOT NULL DEFAULT 0,
  `bucket` BIGINT NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS `nutrition_photos` (
  `id` VARCHAR(128) NOT NULL,
  `owner` VARCHAR(128) NOT NULL,
  `student` VARCHAR(128) NOT NULL,
  `day` VARCHAR(128) NOT NULL,
  `meal` LONGTEXT NOT NULL,
  `note` LONGTEXT NOT NULL,
  `key` LONGTEXT NOT NULL,
  `mime` LONGTEXT NOT NULL,
  `size` BIGINT NOT NULL,
  `reviewed` BIGINT NOT NULL DEFAULT 0,
  `feedback` VARCHAR(128) NOT NULL DEFAULT '',
  `created` LONGTEXT NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE INDEX `nutrition_photos_owner_student_day` ON `nutrition_photos` (`owner`, `student`, `day`);

CREATE TABLE IF NOT EXISTS `nutrition_records` (
  `owner` VARCHAR(128) NOT NULL,
  `student` VARCHAR(128) NOT NULL,
  `data` LONGTEXT NOT NULL,
  `version` BIGINT NOT NULL DEFAULT 0,
  `updated` LONGTEXT NOT NULL,
  PRIMARY KEY (`owner`, `student`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS `rec_assets` (
  `id` VARCHAR(128) NOT NULL,
  `owner` LONGTEXT NOT NULL,
  `course` LONGTEXT NOT NULL,
  `lesson` LONGTEXT,
  `kind` LONGTEXT NOT NULL,
  `key` LONGTEXT NOT NULL,
  `mime` LONGTEXT NOT NULL,
  `size` BIGINT NOT NULL,
  `ready` BIGINT NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS `rec_categories` (
  `id` VARCHAR(128) NOT NULL,
  `owner` LONGTEXT NOT NULL,
  `name` LONGTEXT NOT NULL,
  `icon` LONGTEXT NOT NULL,
  `description` LONGTEXT NOT NULL,
  `position` BIGINT NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS `rec_coupons` (
  `id` VARCHAR(128) NOT NULL,
  `owner` LONGTEXT NOT NULL,
  `code` VARCHAR(128) NOT NULL,
  `course` LONGTEXT,
  `percent` BIGINT NOT NULL,
  `max_uses` BIGINT NOT NULL,
  `used` BIGINT NOT NULL DEFAULT 0,
  `expires` BIGINT NOT NULL,
  `active` BIGINT NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE UNIQUE INDEX `rec_coupons_code_unique` ON `rec_coupons` (`code`);

CREATE TABLE IF NOT EXISTS `rec_courses` (
  `id` VARCHAR(128) NOT NULL,
  `owner` LONGTEXT NOT NULL,
  `data` LONGTEXT NOT NULL,
  `published` BIGINT NOT NULL DEFAULT 0,
  `cover` LONGTEXT,
  `updated` LONGTEXT NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS `rec_customers` (
  `id` VARCHAR(128) NOT NULL,
  `owner` LONGTEXT NOT NULL,
  `phone` VARCHAR(128) NOT NULL,
  `name` LONGTEXT NOT NULL,
  `salt` LONGTEXT NOT NULL,
  `active` BIGINT NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE UNIQUE INDEX `rec_customers_phone_unique` ON `rec_customers` (`phone`);

CREATE TABLE IF NOT EXISTS `rec_grants` (
  `id` VARCHAR(128) NOT NULL,
  `owner` LONGTEXT NOT NULL,
  `customer` LONGTEXT NOT NULL,
  `course` LONGTEXT NOT NULL,
  `order_id` VARCHAR(128) NOT NULL,
  `code_hash` VARCHAR(128) NOT NULL,
  `starts` BIGINT NOT NULL,
  `expires` BIGINT NOT NULL,
  `activated` BIGINT,
  `revoked` BIGINT NOT NULL DEFAULT 0,
  `receipt` LONGTEXT,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE UNIQUE INDEX `rec_grants_code_hash_unique` ON `rec_grants` (`code_hash`);

CREATE UNIQUE INDEX `rec_grants_order_id_unique` ON `rec_grants` (`order_id`);

CREATE TABLE IF NOT EXISTS `rec_lessons` (
  `id` VARCHAR(128) NOT NULL,
  `owner` LONGTEXT NOT NULL,
  `course` LONGTEXT NOT NULL,
  `title` LONGTEXT NOT NULL,
  `description` LONGTEXT NOT NULL,
  `position` BIGINT NOT NULL,
  `duration` BIGINT NOT NULL DEFAULT 0,
  `published` BIGINT NOT NULL DEFAULT 0,
  `video` LONGTEXT,
  `cover` LONGTEXT,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS `rec_orders` (
  `id` VARCHAR(128) NOT NULL,
  `owner` LONGTEXT NOT NULL,
  `course` LONGTEXT NOT NULL,
  `data` LONGTEXT NOT NULL,
  `status` LONGTEXT NOT NULL,
  `coupon` LONGTEXT,
  `claim` LONGTEXT,
  `created` LONGTEXT NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS `rec_progress` (
  `customer` VARCHAR(128) NOT NULL,
  `lesson` VARCHAR(128) NOT NULL,
  `seconds` BIGINT NOT NULL,
  `completed` BIGINT NOT NULL DEFAULT 0,
  PRIMARY KEY (`customer`, `lesson`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS `rec_sessions` (
  `token_hash` VARCHAR(128) NOT NULL,
  `customer` LONGTEXT NOT NULL,
  `expires` BIGINT NOT NULL,
  PRIMARY KEY (`token_hash`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS `rec_uploads` (
  `id` VARCHAR(128) NOT NULL,
  `owner` LONGTEXT NOT NULL,
  `asset` LONGTEXT NOT NULL,
  `r2_id` LONGTEXT NOT NULL,
  `parts` LONGTEXT NOT NULL,
  `expires` BIGINT NOT NULL,
  `status` LONGTEXT NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS `receipts` (
  `id` VARCHAR(128) NOT NULL,
  `owner` VARCHAR(128) NOT NULL,
  `student` VARCHAR(128) NOT NULL,
  `plan` VARCHAR(128) NOT NULL,
  `signature` VARCHAR(128) NOT NULL,
  `number` VARCHAR(128) NOT NULL,
  `data` LONGTEXT NOT NULL,
  `created` LONGTEXT NOT NULL,
  `status` LONGTEXT NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE UNIQUE INDEX `receipts_plan_signature` ON `receipts` (`owner`, `student`, `plan`, `signature`);

CREATE UNIQUE INDEX `receipts_number_unique` ON `receipts` (`number`);

CREATE TABLE IF NOT EXISTS `registrations` (
  `id` VARCHAR(128) NOT NULL,
  `fingerprint` VARCHAR(128) NOT NULL,
  `data` LONGTEXT NOT NULL,
  `created` LONGTEXT NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE UNIQUE INDEX `registrations_fingerprint_unique` ON `registrations` (`fingerprint`);

CREATE TABLE IF NOT EXISTS `staff_accounts` (
  `id` VARCHAR(128) NOT NULL,
  `owner` VARCHAR(128) NOT NULL,
  `username` VARCHAR(128) NOT NULL,
  `name` LONGTEXT NOT NULL,
  `phone` VARCHAR(128) NOT NULL DEFAULT '',
  `role` LONGTEXT NOT NULL,
  `password_hash` LONGTEXT NOT NULL,
  `salt` LONGTEXT NOT NULL,
  `active` BIGINT NOT NULL DEFAULT 1,
  `created` LONGTEXT NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE UNIQUE INDEX `staff_one_owner` ON `staff_accounts` (`owner`);

CREATE UNIQUE INDEX `hostinger_unique_staff_accounts_1` ON `staff_accounts` (`username`);

CREATE TABLE IF NOT EXISTS `staff_audit` (
  `id` VARCHAR(128) NOT NULL,
  `owner` LONGTEXT NOT NULL,
  `actor` LONGTEXT NOT NULL,
  `action` LONGTEXT NOT NULL,
  `target` LONGTEXT NOT NULL,
  `created` LONGTEXT NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS `staff_limits` (
  `id` VARCHAR(128) NOT NULL,
  `hits` BIGINT NOT NULL,
  `bucket` BIGINT NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS `staff_recovery` (
  `hash` VARCHAR(128) NOT NULL,
  `account` LONGTEXT NOT NULL,
  `created` BIGINT NOT NULL,
  `used` BIGINT,
  PRIMARY KEY (`hash`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS `staff_sessions` (
  `token_hash` VARCHAR(128) NOT NULL,
  `account` LONGTEXT NOT NULL,
  `expires` BIGINT NOT NULL,
  PRIMARY KEY (`token_hash`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS `student_accounts` (
  `id` VARCHAR(128) NOT NULL,
  `owner` VARCHAR(128) NOT NULL,
  `student` VARCHAR(128),
  `name` LONGTEXT NOT NULL,
  `username` VARCHAR(128) NOT NULL,
  `password_hash` LONGTEXT NOT NULL,
  `salt` LONGTEXT NOT NULL,
  `active` BIGINT NOT NULL DEFAULT 1,
  `created` LONGTEXT NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE UNIQUE INDEX `student_account_unique` ON `student_accounts` (`owner`, `student`);

CREATE UNIQUE INDEX `hostinger_unique_student_accounts_1` ON `student_accounts` (`username`);

CREATE TABLE IF NOT EXISTS `student_code_vault` (
  `pass` VARCHAR(128) NOT NULL,
  `owner` LONGTEXT NOT NULL,
  `account` LONGTEXT NOT NULL,
  `ciphertext` LONGTEXT NOT NULL,
  PRIMARY KEY (`pass`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS `student_passes` (
  `id` VARCHAR(128) NOT NULL,
  `owner` LONGTEXT NOT NULL,
  `account` VARCHAR(128) NOT NULL,
  `batch` LONGTEXT NOT NULL,
  `code_hash` VARCHAR(128) NOT NULL,
  `starts` BIGINT NOT NULL,
  `expires` BIGINT NOT NULL,
  `label` LONGTEXT NOT NULL,
  `redeemed` BIGINT,
  `revoked` BIGINT NOT NULL DEFAULT 0,
  `created` LONGTEXT NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE INDEX `student_passes_account` ON `student_passes` (`account`, `expires`);

CREATE UNIQUE INDEX `hostinger_unique_student_passes_1` ON `student_passes` (`code_hash`);

CREATE TABLE IF NOT EXISTS `student_sessions` (
  `token_hash` VARCHAR(128) NOT NULL,
  `account` VARCHAR(128) NOT NULL,
  `expires` BIGINT NOT NULL,
  PRIMARY KEY (`token_hash`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE INDEX `student_sessions_account` ON `student_sessions` (`account`);

CREATE TABLE IF NOT EXISTS `student_zoom` (
  `owner` VARCHAR(128) NOT NULL,
  `batch` VARCHAR(128) NOT NULL,
  `url` LONGTEXT NOT NULL,
  `updated` LONGTEXT NOT NULL,
  PRIMARY KEY (`owner`, `batch`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS `studio_backups` (
  `reset_id` VARCHAR(128) NOT NULL,
  `owner` LONGTEXT NOT NULL,
  `kind` VARCHAR(128) NOT NULL,
  `record_id` VARCHAR(128) NOT NULL,
  `data` LONGTEXT NOT NULL,
  `created` LONGTEXT NOT NULL,
  PRIMARY KEY (`reset_id`, `kind`, `record_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS `studio_leads` (
  `id` VARCHAR(128) NOT NULL,
  `owner` VARCHAR(128) NOT NULL,
  `data` LONGTEXT NOT NULL,
  `version` BIGINT NOT NULL DEFAULT 1,
  `updated` LONGTEXT NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE UNIQUE INDEX `studio_leads_owner_id` ON `studio_leads` (`owner`, `id`);

CREATE TABLE IF NOT EXISTS `workspaces` (
  `owner` VARCHAR(128) NOT NULL,
  `data` LONGTEXT NOT NULL,
  `version` BIGINT NOT NULL DEFAULT 0,
  `save_token` LONGTEXT,
  PRIMARY KEY (`owner`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;
