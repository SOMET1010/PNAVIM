-- Migration PNAVIM: Créer les tables de localités, scoring, imports
-- Supprimer les anciennes tables CarteCI si elles existent
DROP TABLE IF EXISTS `domains`;
--> statement-breakpoint
DROP TABLE IF EXISTS `otp_codes`;
--> statement-breakpoint

-- Supprimer les colonnes CarteCI de la table users
ALTER TABLE `users` DROP COLUMN IF EXISTS `prenom`;
--> statement-breakpoint
ALTER TABLE `users` DROP COLUMN IF EXISTS `nom`;
--> statement-breakpoint
ALTER TABLE `users` DROP COLUMN IF EXISTS `fonction`;
--> statement-breakpoint
ALTER TABLE `users` DROP COLUMN IF EXISTS `direction`;
--> statement-breakpoint
ALTER TABLE `users` DROP COLUMN IF EXISTS `organisation`;
--> statement-breakpoint
ALTER TABLE `users` DROP COLUMN IF EXISTS `telephone`;
--> statement-breakpoint
ALTER TABLE `users` DROP COLUMN IF EXISTS `telephoneFixe`;
--> statement-breakpoint
ALTER TABLE `users` DROP COLUMN IF EXISTS `adresse`;
--> statement-breakpoint
ALTER TABLE `users` DROP COLUMN IF EXISTS `siteWeb`;
--> statement-breakpoint
ALTER TABLE `users` DROP COLUMN IF EXISTS `photoUrl`;
--> statement-breakpoint
ALTER TABLE `users` DROP COLUMN IF EXISTS `cardStatus`;
--> statement-breakpoint

-- Table des localités consolidées
CREATE TABLE IF NOT EXISTS `localites` (
  `id` int AUTO_INCREMENT NOT NULL,
  `code_localite` varchar(50),
  `nom_localite` varchar(300) NOT NULL,
  `district` varchar(200),
  `region` varchar(200),
  `departement` varchar(200),
  `sous_prefecture` varchar(200),
  `commune` varchar(200),
  `type_localite` varchar(100),
  `latitude` float,
  `longitude` float,
  `zone_frontaliere` boolean DEFAULT false,
  `population` int,
  `population_estimee` int,
  `couverture_2g` boolean DEFAULT false,
  `couverture_3g` boolean DEFAULT false,
  `couverture_4g` boolean DEFAULT false,
  `service_effectif` boolean DEFAULT false,
  `operateur` varchar(200),
  `avec_site` boolean DEFAULT false,
  `electricite` boolean DEFAULT false,
  `accessibilite` varchar(100),
  `ecole` boolean DEFAULT false,
  `centre_sante` boolean DEFAULT false,
  `structure_administrative` boolean DEFAULT false,
  `critere_strategique` varchar(300),
  `score_total` float DEFAULT 0,
  `rang_priorite` int,
  `source_import` varchar(100),
  `import_id` int,
  `created_at` timestamp NOT NULL DEFAULT (now()),
  `updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `localites_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint

-- Table des paramètres de scoring
CREATE TABLE IF NOT EXISTS `parametres_scoring` (
  `id` int AUTO_INCREMENT NOT NULL,
  `critere` varchar(100) NOT NULL,
  `label` varchar(200) NOT NULL,
  `description` text,
  `poids` float NOT NULL DEFAULT 1,
  `actif` boolean NOT NULL DEFAULT true,
  `ordre` int NOT NULL DEFAULT 0,
  `created_at` timestamp NOT NULL DEFAULT (now()),
  `updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `parametres_scoring_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint

-- Table des imports
CREATE TABLE IF NOT EXISTS `imports` (
  `id` int AUTO_INCREMENT NOT NULL,
  `source` varchar(100) NOT NULL,
  `nom_fichier` varchar(500) NOT NULL,
  `taille_fichier` bigint,
  `nb_lignes_total` int DEFAULT 0,
  `nb_lignes_valides` int DEFAULT 0,
  `nb_lignes_erreur` int DEFAULT 0,
  `nb_doublons` int DEFAULT 0,
  `statut` enum('en_cours','valide','erreur','annule') NOT NULL DEFAULT 'en_cours',
  `mapping` json,
  `erreurs` json,
  `user_id` int,
  `created_at` timestamp NOT NULL DEFAULT (now()),
  `updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `imports_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint

-- Index pour les recherches fréquentes
CREATE INDEX `idx_localites_region` ON `localites` (`region`);
--> statement-breakpoint
CREATE INDEX `idx_localites_departement` ON `localites` (`departement`);
--> statement-breakpoint
CREATE INDEX `idx_localites_score` ON `localites` (`score_total`);
--> statement-breakpoint
CREATE INDEX `idx_localites_import` ON `localites` (`import_id`);
