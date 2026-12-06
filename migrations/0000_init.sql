CREATE TABLE `brands` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`slug` text NOT NULL,
	`category` text DEFAULT 'both' NOT NULL,
	`website_url` text,
	`created_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `brands_slug_unique` ON `brands` (`slug`);--> statement-breakpoint
CREATE TABLE `ingredients` (
	`id` text PRIMARY KEY NOT NULL,
	`inci_name` text NOT NULL,
	`display_name` text NOT NULL,
	`aliases` text DEFAULT '[]' NOT NULL,
	`families` text DEFAULT '[]' NOT NULL,
	`ocular_risk_category` text,
	`risk_severity` text,
	`summary` text,
	`description` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `ingredients_inci_name_unique` ON `ingredients` (`inci_name`);--> statement-breakpoint
CREATE TABLE `product_ingredients` (
	`product_id` text NOT NULL,
	`ingredient_id` text NOT NULL,
	`position_index` integer NOT NULL,
	PRIMARY KEY(`product_id`, `ingredient_id`),
	FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`ingredient_id`) REFERENCES `ingredients`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `pi_ingredient_idx` ON `product_ingredients` (`ingredient_id`);--> statement-breakpoint
CREATE TABLE `products` (
	`id` text PRIMARY KEY NOT NULL,
	`brand_id` text NOT NULL,
	`name` text NOT NULL,
	`name_key` text NOT NULL,
	`product_type` text DEFAULT 'other' NOT NULL,
	`barcode` text,
	`raw_ingredients_text` text NOT NULL,
	`source_type` text DEFAULT 'manual' NOT NULL,
	`created_by_user_id` text,
	`created_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	FOREIGN KEY (`brand_id`) REFERENCES `brands`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `products_brand_name_key` ON `products` (`brand_id`,`name_key`);--> statement-breakpoint
CREATE UNIQUE INDEX `products_barcode_key` ON `products` (`barcode`) WHERE "products"."barcode" is not null;--> statement-breakpoint
CREATE INDEX `products_type_idx` ON `products` (`product_type`);--> statement-breakpoint
CREATE TABLE `user_product_shelf` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`product_id` text NOT NULL,
	`status` text NOT NULL,
	`reaction_symptoms` text DEFAULT '[]' NOT NULL,
	`notes` text,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `shelf_user_product_key` ON `user_product_shelf` (`user_id`,`product_id`);--> statement-breakpoint
CREATE INDEX `shelf_user_idx` ON `user_product_shelf` (`user_id`);--> statement-breakpoint
CREATE TABLE `user_profiles` (
	`user_id` text PRIMARY KEY NOT NULL,
	`presets` text DEFAULT '[]' NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `user_triggers` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`ingredient_id` text,
	`family` text,
	`raw_term` text,
	`severity` text DEFAULT 'moderate' NOT NULL,
	`notes` text,
	`created_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	FOREIGN KEY (`ingredient_id`) REFERENCES `ingredients`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `triggers_user_idx` ON `user_triggers` (`user_id`);