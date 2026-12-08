import {
	pgTable,
	serial,
	bigserial,
	integer,
	smallint,
	text,
	boolean,
	timestamp,
	date,
	index,
	uniqueIndex,
	primaryKey
} from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';
import { user } from './auth.schema';

// List of archaeological / academic institutions — synced from the AIS CR OAI-PMH endpoint
// (https://api.aiscr.cz/2.2/oai?verb=ListRecords&metadataPrefix=oai_dc&set=organizace).
export const institution = pgTable(
	'institution',
	{
		id: serial('id').primaryKey(),
		externalId: text('external_id'), // ORG-000193 from AIS CR
		name: text('name').notNull(),
		shortName: text('short_name'),
		nameEn: text('name_en'),
		address: text('address'),
		email: text('email'),
		ico: text('ico'),
		country: text('country').notNull().default('CZ'), // ISO 3166-1 alpha-2
		// Diacritics-stripped, lowercased, whitespace-collapsed name — for dedup within a country.
		nameNormalized: text('name_normalized').notNull().default(''),
		source: text('source').notNull().default('aiscr'), // 'aiscr' | 'user'
		createdByUserId: text('created_by_user_id').references(() => user.id, { onDelete: 'set null' }),
		createdAt: timestamp('created_at').defaultNow().notNull(),
		updatedAt: timestamp('updated_at')
			.defaultNow()
			.$onUpdate(() => new Date())
			.notNull()
	},
	(t) => [
		uniqueIndex('institution_external_id_uq').on(t.externalId),
		index('institution_country_norm_idx').on(t.country, t.nameNormalized)
	]
);

// Game-specific user profile (1:1 with auth user).
export const userProfile = pgTable('user_profile', {
	userId: text('user_id')
		.primaryKey()
		.references(() => user.id, { onDelete: 'cascade' }),
	institutionId: integer('institution_id').references(() => institution.id, {
		onDelete: 'set null'
	}),
	institutionOther: text('institution_other'),
	country: text('country'), // ISO 3166-1 alpha-2 — for the country leaderboard (from onboarding)
	role: text('role').notNull(), // bc_student | ma_student | phd_student | academic | professional | amateur
	isVerified: boolean('is_verified').notNull().default(false),
	isAdmin: boolean('is_admin').notNull().default(false),
	interestsPeriods: text('interests_periods').array().notNull().default([]),
	interestsCategories: text('interests_categories').array().notNull().default([]), // photo_category.id
	interestsMaterials: text('interests_materials').array().notNull().default([]),
	uiLanguage: text('ui_language').notNull().default('cs'),
	// Pre-picked next photo (so prefetch points to the actual photo that load() will return next).
	nextPhotoId: integer('next_photo_id'),
	// Duolingo-style streak (consecutive days with at least one finished round).
	streakCount: integer('streak_count').notNull().default(0),
	streakLastDate: date('streak_last_date'),
	// Initial qualifying tutorial completion (null = not done yet).
	tutorialCompletedAt: timestamp('tutorial_completed_at'),
	onboardedAt: timestamp('onboarded_at'),
	createdAt: timestamp('created_at').defaultNow().notNull(),
	updatedAt: timestamp('updated_at')
		.defaultNow()
		.$onUpdate(() => new Date())
		.notNull()
});

// AMCR vocabulary — from data/vocab_terms.csv.
// id = HES-000709 etc. Two-level tree via category_* fields.
export const photoCategory = pgTable(
	'photo_category',
	{
		id: text('id').primaryKey(), // HES-xxxxxx
		cvatId: integer('cvat_id'),
		categoryCs: text('category_cs').notNull(),
		termCs: text('term_cs').notNull(),
		categoryEn: text('category_en').notNull(),
		termEn: text('term_en').notNull(),
		displayOrder: integer('display_order'),
		hasPhotos: boolean('has_photos').notNull().default(false)
	},
	(t) => [
		index('photo_category_term_en_idx').on(t.termEn),
		index('photo_category_category_cs_idx').on(t.categoryCs)
	]
);

// Mapping PAS folder slug → AMCR category. Either from pas2amcr filter or manual.
export const pasFolderMapping = pgTable('pas_folder_mapping', {
	folderSlug: text('folder_slug').primaryKey(), // e.g. "bow_brooch"
	pasLabel: text('pas_label').notNull(), // e.g. "Bow brooch"
	amcrCategoryId: text('amcr_category_id')
		.notNull()
		.references(() => photoCategory.id),
	mappingSource: text('mapping_source').notNull(), // 'pas2amcr' | 'manual'
	mappingRelation: text('mapping_relation'), // skos:exactMatch etc.; null for manual
	createdAt: timestamp('created_at').defaultNow().notNull()
});

// Individual photo file on disk.
export const photo = pgTable(
	'photo',
	{
		id: serial('id').primaryKey(),
		categoryId: text('category_id')
			.notNull()
			.references(() => photoCategory.id),
		pasFolder: text('pas_folder').notNull(), // denormalized for filter
		relativePath: text('relative_path').notNull().unique(), // e.g. "axehead/12345.jpg"
		filename: text('filename').notNull(),
		isExcluded: boolean('is_excluded').notNull().default(false),
		// --- Provenance / licensing (CC BY attribution) ---
		// provider drives the default license + credit (see $lib/license.ts):
		//   'pas'  → Portable Antiquities Scheme (British) → CC BY 4.0
		//   'amcr' → Archeologický informační systém ČR    → CC BY-NC 4.0
		provider: text('provider').notNull().default('pas'),
		recordId: text('record_id'), // source identifier, if known
		sourceUrl: text('source_url'), // canonical record URL, if known
		attributionAuthor: text('attribution_author'), // creator/rights holder, if known
		attributionTitle: text('attribution_title'), // work title, if known
		importedAt: timestamp('imported_at').defaultNow().notNull()
	},
	(t) => [
		index('photo_category_idx').on(t.categoryId),
		index('photo_pas_folder_idx').on(t.pasFolder)
	]
);

// User-submitted reports of problematic photos (nonsense content, placeholder image,
// wrong category, …). Reviewed by admins; an excluded photo gets photo.isExcluded = true.
export const photoReport = pgTable(
	'photo_report',
	{
		id: serial('id').primaryKey(),
		photoId: integer('photo_id')
			.notNull()
			.references(() => photo.id),
		// Nullable + SET NULL so account deletion keeps the report but drops the identity.
		userId: text('user_id').references(() => user.id, { onDelete: 'set null' }),
		reason: text('reason').notNull(), // 'nonsense' | 'placeholder' | 'wrong_category' | 'other'
		note: text('note'), // optional free text
		resolvedAt: timestamp('resolved_at'),
		createdAt: timestamp('created_at').defaultNow().notNull()
	},
	(t) => [index('photo_report_photo_idx').on(t.photoId)]
);

// Append-only answer log. Never updated, never deleted.
// All derived scores (reliability, posteriors, leaderboard) are rematerialized from this.
export const answer = pgTable(
	'answer',
	{
		id: bigserial('id', { mode: 'number' }).primaryKey(),
		// Nullable + SET NULL so account deletion anonymizes answers (GDPR right to be forgotten).
		// Anonymous rows still contribute to per-photo community stats; leaderboard joins user
		// so they are naturally excluded.
		userId: text('user_id').references(() => user.id, { onDelete: 'set null' }),
		photoId: integer('photo_id')
			.notNull()
			.references(() => photo.id),
		field: text('field').notNull(), // 'category' (later: 'type', 'view', 'damage', ...)
		value: text('value').notNull(), // chosen value (category_id for 'category', enum string for others)
		isCorrect: boolean('is_correct'), // null if not gold; for 'category' always known
		wasGold: boolean('was_gold').notNull().default(false),
		confidence: smallint('confidence'), // 0..4 slider; null for plain enum/multichoice
		durationMs: integer('duration_ms'),
		distractors: text('distractors').array(), // shown alternatives, for replay/analysis
		createdAt: timestamp('created_at').defaultNow().notNull()
	},
	(t) => [
		index('answer_user_idx').on(t.userId),
		index('answer_photo_field_idx').on(t.photoId, t.field),
		index('answer_user_field_idx').on(t.userId, t.field)
	]
);

// Daily challenge — auto-generated set of 10 photos per day, same for everyone.
export const dailyChallenge = pgTable(
	'daily_challenge',
	{
		id: serial('id').primaryKey(),
		challengeDate: date('challenge_date').notNull(),
		createdAt: timestamp('created_at').defaultNow().notNull()
	},
	(t) => [uniqueIndex('daily_challenge_date_uq').on(t.challengeDate)]
);

export const dailyChallengePhoto = pgTable(
	'daily_challenge_photo',
	{
		challengeId: integer('challenge_id')
			.notNull()
			.references(() => dailyChallenge.id, { onDelete: 'cascade' }),
		photoId: integer('photo_id')
			.notNull()
			.references(() => photo.id),
		position: integer('position').notNull()
	},
	(t) => [
		primaryKey({ columns: [t.challengeId, t.photoId] }),
		index('daily_challenge_photo_challenge_idx').on(t.challengeId)
	]
);

// Each completed round of play (20 photos, speed round, daily challenge, …).
// One row per finished session. Used for streaks, personal bests, daily leaderboard.
export const roundSession = pgTable(
	'round_session',
	{
		id: serial('id').primaryKey(),
		// Nullable + SET NULL so account deletion anonymizes rounds (GDPR).
		userId: text('user_id').references(() => user.id, { onDelete: 'set null' }),
		mode: text('mode').notNull(), // 'random' | 'specialty' | 'learn' | 'speed' | 'daily'
		startedAt: timestamp('started_at'),
		endedAt: timestamp('ended_at').defaultNow().notNull(),
		photosCompleted: integer('photos_completed').notNull(),
		totalScored: integer('total_scored').notNull().default(0),
		correctCount: integer('correct_count').notNull().default(0),
		unknownCount: integer('unknown_count').notNull().default(0),
		dailyChallengeId: integer('daily_challenge_id').references(() => dailyChallenge.id)
	},
	(t) => [
		index('round_session_user_mode_idx').on(t.userId, t.mode),
		index('round_session_user_ended_idx').on(t.userId, t.endedAt),
		index('round_session_daily_idx').on(t.dailyChallengeId)
	]
);

// User-submitted feedback (rating + free text). Kept anonymous-by-default — when the
// user deletes their account, user_id goes NULL so historical feedback survives without
// identifying anyone.
export const feedback = pgTable(
	'feedback',
	{
		id: serial('id').primaryKey(),
		userId: text('user_id').references(() => user.id, { onDelete: 'set null' }),
		rating: smallint('rating').notNull(), // 1..5
		text: text('text'),
		context: text('context'), // 'menu' | 'round-end-random' | 'round-end-specialty' | 'round-end-learn' | 'round-end-speed' | 'round-end-daily' | 'tutorial-end'
		createdAt: timestamp('created_at').defaultNow().notNull()
	},
	(t) => [index('feedback_created_idx').on(t.createdAt)]
);

// User-favorited photos.
export const favorite = pgTable(
	'favorite',
	{
		userId: text('user_id')
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' }),
		photoId: integer('photo_id')
			.notNull()
			.references(() => photo.id),
		note: text('note'),
		createdAt: timestamp('created_at').defaultNow().notNull()
	},
	(t) => [primaryKey({ columns: [t.userId, t.photoId] })]
);

// --- relations (Drizzle query API) ---
export const userProfileRelations = relations(userProfile, ({ one }) => ({
	user: one(user, { fields: [userProfile.userId], references: [user.id] }),
	institution: one(institution, {
		fields: [userProfile.institutionId],
		references: [institution.id]
	})
}));

export const photoRelations = relations(photo, ({ one, many }) => ({
	category: one(photoCategory, {
		fields: [photo.categoryId],
		references: [photoCategory.id]
	}),
	answers: many(answer),
	favoritedBy: many(favorite)
}));

export const photoCategoryRelations = relations(photoCategory, ({ many }) => ({
	photos: many(photo)
}));

export const answerRelations = relations(answer, ({ one }) => ({
	user: one(user, { fields: [answer.userId], references: [user.id] }),
	photo: one(photo, { fields: [answer.photoId], references: [photo.id] })
}));

export const favoriteRelations = relations(favorite, ({ one }) => ({
	user: one(user, { fields: [favorite.userId], references: [user.id] }),
	photo: one(photo, { fields: [favorite.photoId], references: [photo.id] })
}));

export * from './auth.schema';
