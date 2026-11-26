PRAGMA defer_foreign_keys=TRUE;
CREATE TABLE IF NOT EXISTS "d1_migrations"(
		id         INTEGER PRIMARY KEY AUTOINCREMENT,
		name       TEXT UNIQUE,
		applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
);
INSERT INTO "d1_migrations" ("id","name","applied_at") VALUES(1,'0000_unusual_pete_wisdom.sql','2026-11-15 15:04:00');
CREATE TABLE `lgas` (
	`code` text NOT NULL,
	`state_code` text NOT NULL,
	`name` text NOT NULL,
	`is_active` integer DEFAULT 1 NOT NULL,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	PRIMARY KEY(`state_code`, `code`),
	FOREIGN KEY (`state_code`) REFERENCES `states`(`code`) ON UPDATE no action ON DELETE cascade
);
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ABANORTH01','AB','Aba North',1,'2026-11-15 15:40:25');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ABASOUTH02','AB','Aba South',1,'2026-11-15 15:40:25');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('AROCHUKWU03','AB','Arochukwu',1,'2026-11-15 15:40:25');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('BENDE04','AB','Bende',1,'2026-11-15 15:40:25');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IKWUANO05','AB','Ikwuano',1,'2026-11-15 15:40:25');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ISIALANGWA06','AB','Isiala Ngwa North',1,'2026-11-15 15:40:25');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ISIALANGWA07','AB','Isiala Ngwa South',1,'2026-11-15 15:40:25');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ISUIKWUATO08','AB','Isuikwuato',1,'2026-11-15 15:40:25');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OBINGWA09','AB','Obi Ngwa',1,'2026-11-15 15:40:25');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OHAFIA10','AB','Ohafia',1,'2026-11-15 15:40:25');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OSISIOMA11','AB','Osisioma',1,'2026-11-15 15:40:25');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('UGWUNAGBO12','AB','Ugwunagbo',1,'2026-11-15 15:40:25');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('UKWAEAST13','AB','Ukwa East',1,'2026-11-15 15:40:25');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('UKWAWEST14','AB','Ukwa West',1,'2026-11-15 15:40:25');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('UMUAHIANOR15','AB','Umuahia North',1,'2026-11-15 15:40:25');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('UMUAHIASOU16','AB','Umuahia South',1,'2026-11-15 15:40:25');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('UMUNNEOCHI17','AB','Umu Nneochi',1,'2026-11-15 15:40:25');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('DEMSA01','AD','Demsa',1,'2026-11-15 15:40:25');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('FUFORE02','AD','Fufore',1,'2026-11-15 15:40:25');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('GANYE03','AD','Ganye',1,'2026-11-15 15:40:25');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('GIREI04','AD','Girei',1,'2026-11-15 15:40:25');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('GOMBI05','AD','Gombi',1,'2026-11-15 15:40:25');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('GUYUK06','AD','Guyuk',1,'2026-11-15 15:40:25');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('HONG07','AD','Hong',1,'2026-11-15 15:40:25');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('JADA08','AD','Jada',1,'2026-11-15 15:40:25');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('LAMURDE09','AD','Lamurde',1,'2026-11-15 15:40:25');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('MADAGALI10','AD','Madagali',1,'2026-11-15 15:40:25');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('MAIHA11','AD','Maiha',1,'2026-11-15 15:40:25');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('MAYOBELWA12','AD','Mayo-Belwa',1,'2026-11-15 15:40:25');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('MICHIKA13','AD','Michika',1,'2026-11-15 15:40:25');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('MUBINORTH14','AD','Mubi North',1,'2026-11-15 15:40:25');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('MUBISOUTH15','AD','Mubi South',1,'2026-11-15 15:40:25');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('NUMAN16','AD','Numan',1,'2026-11-15 15:40:25');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('SHELLENG17','AD','Shelleng',1,'2026-11-15 15:40:25');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('SONG18','AD','Song',1,'2026-11-15 15:40:25');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('TOUNGO19','AD','Toungo',1,'2026-11-15 15:40:25');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('YOLANORTH20','AD','Yola North',1,'2026-11-15 15:40:25');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('YOLASOUTH21','AD','Yola South',1,'2026-11-15 15:40:25');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ABAK01','AK','Abak',1,'2026-11-15 15:40:25');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('EASTERNOBO02','AK','Eastern Obolo',1,'2026-11-15 15:40:25');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('EKET03','AK','Eket',1,'2026-11-15 15:40:25');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ESITEKET04','AK','Esit Eket',1,'2026-11-15 15:40:25');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ESSIENUDIM05','AK','Essien Udim',1,'2026-11-15 15:40:25');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ETIMEKPO06','AK','Etim Ekpo',1,'2026-11-15 15:40:25');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ETINAN07','AK','Etinan',1,'2026-11-15 15:40:25');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IBENO08','AK','Ibeno',1,'2026-11-15 15:40:25');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IBESIKPOAS09','AK','Ibesikpo Asutan',1,'2026-11-15 15:40:25');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IBIONOIBOM10','AK','Ibiono-Ibom',1,'2026-11-15 15:40:25');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IKA11','AK','Ika',1,'2026-11-15 15:40:25');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IKONO12','AK','Ikono',1,'2026-11-15 15:40:25');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IKOTABASI13','AK','Ikot Abasi',1,'2026-11-15 15:40:25');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IKOTEKPENE14','AK','Ikot Ekpene',1,'2026-11-15 15:40:25');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('INI15','AK','Ini',1,'2026-11-15 15:40:25');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ITU16','AK','Itu',1,'2026-11-15 15:40:25');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('MBO17','AK','Mbo',1,'2026-11-15 15:40:25');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('MKPATENIN18','AK','Mkpat-Enin',1,'2026-11-15 15:40:25');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('NSITATAI19','AK','Nsit-Atai',1,'2026-11-15 15:40:25');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('NSITIBOM20','AK','Nsit-Ibom',1,'2026-11-15 15:40:25');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('NSITUBIUM21','AK','Nsit-Ubium',1,'2026-11-15 15:40:25');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OBOTAKARA22','AK','Obot Akara',1,'2026-11-15 15:40:25');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OKOBO23','AK','Okobo',1,'2026-11-15 15:40:25');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ONNA24','AK','Onna',1,'2026-11-15 15:40:25');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ORON25','AK','Oron',1,'2026-11-15 15:40:25');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ORUKANAM26','AK','Oruk Anam',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('UDUNGUKO27','AK','Udung-Uko',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('UKANAFUN28','AK','Ukanafun',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('URUAN29','AK','Uruan',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('URUEOFFONG30','AK','Urue-Offong/Oruko',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('UYO31','AK','Uyo',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('AGUATA01','AN','Aguata',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ANAMBRAEAS02','AN','Anambra East',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ANAMBRAWES03','AN','Anambra West',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ANAOCHA04','AN','Anaocha',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('AWKANORTH05','AN','Awka North',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('AWKASOUTH06','AN','Awka South',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('AYAMELUM07','AN','Ayamelum',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('DUNUKOFIA08','AN','Dunukofia',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('EKWUSIGO09','AN','Ekwusigo',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IDEMILINOR10','AN','Idemili North',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IDEMILISOU11','AN','Idemili South',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IHIALA12','AN','Ihiala',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('NJIKOKA13','AN','Njikoka',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('NNEWINORTH14','AN','Nnewi North',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('NNEWISOUTH15','AN','Nnewi South',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OGBARU16','AN','Ogbaru',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ONITSHANOR17','AN','Onitsha North',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ONITSHASOU18','AN','Onitsha South',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ORUMBANORT19','AN','Orumba North',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ORUMBASOUT20','AN','Orumba South',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OYI21','AN','Oyi',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ALKALERI01','BA','Alkaleri',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('BAUCHI02','BA','Bauchi',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('BOGORO03','BA','Bogoro',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('DAMBAN04','BA','Damban',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('DARAZO05','BA','Darazo',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('DASS06','BA','Dass',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('GAMAWA07','BA','Gamawa',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('GANJUWA08','BA','Ganjuwa',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('GIADE09','BA','Giade',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ITASGADAU10','BA','Itas/Gadau',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('JAMAARE11','BA','Jama''are',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('KATAGUM12','BA','Katagum',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('KIRFI13','BA','Kirfi',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('MISAU14','BA','Misau',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('NINGI15','BA','Ningi',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('SHIRA16','BA','Shira',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('TAFAWABALE17','BA','Tafawa Balewa',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('TORO18','BA','Toro',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('WARJI19','BA','Warji',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ZAKI20','BA','Zaki',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('BRASS01','BY','Brass',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('EKEREMOR02','BY','Ekeremor',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('KOLOKUMAOP03','BY','Kolokuma/Opokuma',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('NEMBE04','BY','Nembe',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OGBIA05','BY','Ogbia',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('SAGBAMA06','BY','Sagbama',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('SOUTHERNIJ07','BY','Southern Ijaw',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('YENAGOA08','BY','Yenagoa',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ADO01','BE','Ado',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('AGATU02','BE','Agatu',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('APA03','BE','Apa',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('BURUKU04','BE','Buruku',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('GBOKO05','BE','Gboko',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('GUMA06','BE','Guma',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('GWEREAST07','BE','Gwer East',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('GWERWEST08','BE','Gwer West',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('KATSINAALA09','BE','Katsina-Ala',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('KONSHISHA10','BE','Konshisha',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('KWANDE11','BE','Kwande',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('LOGO12','BE','Logo',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('MAKURDI13','BE','Makurdi',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OBI14','BE','Obi',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OGBADIBO15','BE','Ogbadibo',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OHIMINI16','BE','Ohimini',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OJU17','BE','Oju',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OKPOKWU18','BE','Okpokwu',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OTUKPO19','BE','Otukpo',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('TARKA20','BE','Tarka',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('UKUM21','BE','Ukum',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('USHONGO22','BE','Ushongo',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('VANDEIKYA23','BE','Vandeikya',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ABADAM01','BO','Abadam',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ASKIRAUBA02','BO','Askira/Uba',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('BAMA03','BO','Bama',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('BAYO04','BO','Bayo',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('BIU05','BO','Biu',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('CHIBOK06','BO','Chibok',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('DAMBOA07','BO','Damboa',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('DIKWA08','BO','Dikwa',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('GUBIO09','BO','Gubio',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('GUZAMALA10','BO','Guzamala',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('GWOZA11','BO','Gwoza',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('HAWUL12','BO','Hawul',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('JERE13','BO','Jere',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('KAGA14','BO','Kaga',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('KALABALGE15','BO','Kala/Balge',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('KONDUGA16','BO','Konduga',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('KUKAWA17','BO','Kukawa',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('KWAYAKUSAR18','BO','Kwaya Kusar',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('MAFA19','BO','Mafa',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('MAGUMERI20','BO','Magumeri',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('MAIDUGURI21','BO','Maiduguri',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('MARTE22','BO','Marte',1,'2026-11-15 15:40:30');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('MOBBAR23','BO','Mobbar',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('MONGUNO24','BO','Monguno',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('NGALA25','BO','Ngala',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('NGANZAI26','BO','Nganzai',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('SHANI27','BO','Shani',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ABI01','CR','Abi',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('AKAMKPA02','CR','Akamkpa',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('AKPABUYO03','CR','Akpabuyo',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('BAKASSI04','CR','Bakassi',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('BEKWARRA05','CR','Bekwarra',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('BIASE06','CR','Biase',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('BOKI07','CR','Boki',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('CALABARMUN08','CR','Calabar Municipal',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('CALABARSOU09','CR','Calabar South',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ETUNG10','CR','Etung',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IKOM11','CR','Ikom',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OBANLIKU12','CR','Obanliku',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OBUBRA13','CR','Obubra',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OBUDU14','CR','Obudu',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ODUKPANI15','CR','Odukpani',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OGOJA16','CR','Ogoja',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('YAKUUR17','CR','Yakuur',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('YALA18','CR','Yala',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ANIOCHANOR01','DE','Aniocha North',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ANIOCHASOU02','DE','Aniocha South',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('BOMADI03','DE','Bomadi',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('BURUTU04','DE','Burutu',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ETHIOPEEAS05','DE','Ethiope East',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ETHIOPEWES06','DE','Ethiope West',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IKANORTHEA07','DE','Ika North East',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IKASOUTH08','DE','Ika South',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ISOKONORTH09','DE','Isoko North',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ISOKOSOUTH10','DE','Isoko South',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('NDOKWAEAST11','DE','Ndokwa East',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('NDOKWAWEST12','DE','Ndokwa West',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OKPE13','DE','Okpe',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OSHIMILINO14','DE','Oshimili North',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OSHIMILISO15','DE','Oshimili South',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('PATANI16','DE','Patani',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('SAPELE17','DE','Sapele',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('UDU18','DE','Udu',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('UGHELLINOR19','DE','Ughelli North',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('UGHELLISOU20','DE','Ughelli South',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('UKWUANI21','DE','Ukwuani',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('UVWIE22','DE','Uvwie',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('WARRINORTH23','DE','Warri North',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('WARRISOUTH24','DE','Warri South',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('WARRISOUTH25','DE','Warri South West',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ABAKALIKI01','EB','Abakaliki',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('AFIKPONORT02','EB','Afikpo North',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('AFIKPOSOUT03','EB','Afikpo South',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('EBONYI04','EB','Ebonyi',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('EZZANORTH05','EB','Ezza North',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('EZZASOUTH06','EB','Ezza South',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IKWO07','EB','Ikwo',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ISHIELU08','EB','Ishielu',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IVO09','EB','Ivo',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IZZI10','EB','Izzi',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OHAOZARA11','EB','Ohaozara',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OHAUKWU12','EB','Ohaukwu',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ONICHA13','EB','Onicha',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('AKOKOEDO01','ED','Akoko-Edo',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('EGOR02','ED','Egor',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ESANCENTRA03','ED','Esan Central',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ESANNORTHE04','ED','Esan North-East',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ESANSOUTHE05','ED','Esan South-East',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ESANWEST06','ED','Esan West',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ETSAKOCENT07','ED','Etsako Central',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ETSAKOEAST08','ED','Etsako East',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ETSAKOWEST09','ED','Etsako West',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IGUEBEN10','ED','Igueben',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IKPOBAOKHA11','ED','Ikpoba-Okha',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OREDO12','ED','Oredo',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ORHIONMWON13','ED','Orhionmwon',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OVIANORTHE14','ED','Ovia North-East',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OVIASOUTHW15','ED','Ovia South-West',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OWANEAST16','ED','Owan East',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OWANWEST17','ED','Owan West',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('UHUNMWONDE18','ED','Uhunmwonde',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ADOEKITI01','EK','Ado-Ekiti',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('EFON02','EK','Efon',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('EKITIEAST03','EK','Ekiti East',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('EKITISOUTH04','EK','Ekiti South-West',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('EKITIWEST05','EK','Ekiti West',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('EMURE06','EK','Emure',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('GBONYIN07','EK','Gbonyin',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IDOOSI08','EK','Ido-Osi',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IJERO09','EK','Ijero',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IKERE10','EK','Ikere',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IKOLE11','EK','Ikole',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ILEJEMEJE12','EK','Ilejemeje',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IREPODUNIF13','EK','Irepodun/Ifelodun',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ISEORUN14','EK','Ise/Orun',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('MOBA15','EK','Moba',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OYE16','EK','Oye',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ANINRI01','EN','Aninri',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('AWGU02','EN','Awgu',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ENUGUEAST03','EN','Enugu East',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ENUGUNORTH04','EN','Enugu North',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ENUGUSOUTH05','EN','Enugu South',1,'2026-11-15 15:40:35');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('EZEAGU06','EN','Ezeagu',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IGBOETITI07','EN','Igbo Etiti',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IGBOEZENOR08','EN','Igbo Eze North',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IGBOEZESOU09','EN','Igbo Eze South',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ISIUZO10','EN','Isi Uzo',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('NKANUEAST11','EN','Nkanu East',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('NKANUWEST12','EN','Nkanu West',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('NSUKKA13','EN','Nsukka',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OJIRIVER14','EN','Oji River',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('UDENU15','EN','Udenu',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('UDI16','EN','Udi',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('UZOUWANI17','EN','Uzo-Uwani',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ABAJI01','FC','Abaji',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ABUJAMUNIC02','FC','Abuja Municipal',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('BWARI03','FC','Bwari',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('GWAGWALADA04','FC','Gwagwalada',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('KUJE05','FC','Kuje',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('KWALI06','FC','Kwali',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('AKKO01','GO','Akko',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('BALANGA02','GO','Balanga',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('BILLIRI03','GO','Billiri',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('DUKKU04','GO','Dukku',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('FUNAKAYE05','GO','Funakaye',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('GOMBE06','GO','Gombe',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('KALTUNGO07','GO','Kaltungo',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('KWAMI08','GO','Kwami',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('NAFADA09','GO','Nafada',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('SHONGOM10','GO','Shongom',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('YAMALTUDEB11','GO','Yamaltu/Deba',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ABOHMBAISE01','IM','Aboh Mbaise',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('AHIAZUMBAI02','IM','Ahiazu Mbaise',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('EHIMEMBANO03','IM','Ehime Mbano',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('EZINIHITTE04','IM','Ezinihitte',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IDEATONORT05','IM','Ideato North',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IDEATOSOUT06','IM','Ideato South',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IHITTEUBOM07','IM','Ihitte/Uboma',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IKEDURU08','IM','Ikeduru',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ISIALAMBAN09','IM','Isiala Mbano',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ISU10','IM','Isu',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('MBAITOLI11','IM','Mbaitoli',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('NGOROKPALA12','IM','Ngor Okpala',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('NJABA13','IM','Njaba',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('NKWERRE14','IM','Nkwerre',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('NWANGELE15','IM','Nwangele',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OBOWO16','IM','Obowo',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OGUTA17','IM','Oguta',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OHAJIEGBEM18','IM','Ohaji/Egbema',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OKIGWE19','IM','Okigwe',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ONUIMO20','IM','Onuimo',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ORLU21','IM','Orlu',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ORSU22','IM','Orsu',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ORUEAST23','IM','Oru East',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ORUWEST24','IM','Oru West',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OWERRIMUNI25','IM','Owerri Municipal',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OWERRINORT26','IM','Owerri North',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OWERRIWEST27','IM','Owerri West',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('AUYO01','JI','Auyo',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('BABURA02','JI','Babura',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('BIRINIWA03','JI','Biriniwa',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('BIRNINKUDU04','JI','Birnin Kudu',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('BUJI05','JI','Buji',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('DUTSE06','JI','Dutse',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('GAGARAWA07','JI','Gagarawa',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('GARKI08','JI','Garki',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('GUMEL09','JI','Gumel',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('GURI10','JI','Guri',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('GWARAM11','JI','Gwaram',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('GWIWA12','JI','Gwiwa',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('HADEJIA13','JI','Hadejia',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('JAHUN14','JI','Jahun',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('KAFINHAUSA15','JI','Kafin Hausa',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('KAUGAMA16','JI','Kaugama',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('KAZAURE17','JI','Kazaure',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('KIRIKASAMA18','JI','Kiri Kasama',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('KIYAWA19','JI','Kiyawa',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('MAIGATARI20','JI','Maigatari',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('MALAMMADOR21','JI','Malam Madori',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('MIGA22','JI','Miga',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('RINGIM23','JI','Ringim',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('RONI24','JI','Roni',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('SULETANKAR25','JI','Sule Tankarkar',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('TAURA26','JI','Taura',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('YANKWASHI27','JI','Yankwashi',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('BIRNINGWAR01','KD','Birnin Gwari',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('CHIKUN02','KD','Chikun',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('GIWA03','KD','Giwa',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IGABI04','KD','Igabi',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IKARA05','KD','Ikara',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('JABA06','KD','Jaba',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('JEMAA07','KD','Jema''a',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('KACHIA08','KD','Kachia',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('KADUNANORT09','KD','Kaduna North',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('KADUNASOUT10','KD','Kaduna South',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('KAGARKO11','KD','Kagarko',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('KAJURU12','KD','Kajuru',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('KAURA13','KD','Kaura',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('KAURU14','KD','Kauru',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('KUBAU15','KD','Kubau',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('KUDAN16','KD','Kudan',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('LERE17','KD','Lere',1,'2026-11-15 15:40:39');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('MAKARFI18','KD','Makarfi',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('SABONGARI19','KD','Sabon Gari',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('SANGA20','KD','Sanga',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('SOBA21','KD','Soba',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ZANGONKATA22','KD','Zangon Kataf',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ZARIA23','KD','Zaria',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('AJINGI01','KN','Ajingi',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ALBASU02','KN','Albasu',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('BAGWAI03','KN','Bagwai',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('BEBEJI04','KN','Bebeji',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('BICHI05','KN','Bichi',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('BUNKURE06','KN','Bunkure',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('DALA07','KN','Dala',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('DAMBATTA08','KN','Dambatta',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('DAWAKINKUD09','KN','Dawakin Kudu',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('DAWAKINTOF10','KN','Dawakin Tofa',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('DOGUWA11','KN','Doguwa',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('FAGGE12','KN','Fagge',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('GABASAWA13','KN','Gabasawa',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('GARKO14','KN','Garko',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('GARUNMALLA15','KN','Garun Mallam',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('GAYA16','KN','Gaya',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('GEZAWA17','KN','Gezawa',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('GWALE18','KN','Gwale',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('GWARZO19','KN','Gwarzo',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('KABO20','KN','Kabo',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('KANOMUNICI21','KN','Kano Municipal',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('KARAYE22','KN','Karaye',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('KIBIYA23','KN','Kibiya',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('KIRU24','KN','Kiru',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('KUMBOTSO25','KN','Kumbotso',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('KUNCHI26','KN','Kunchi',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('KURA27','KN','Kura',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('MADOBI28','KN','Madobi',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('MAKODA29','KN','Makoda',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('MINJIBIR30','KN','Minjibir',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('NASARAWA31','KN','Nasarawa',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('RANO32','KN','Rano',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('RIMINGADO33','KN','Rimin Gado',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ROGO34','KN','Rogo',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('SHANONO35','KN','Shanono',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('SUMAILA36','KN','Sumaila',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('TAKAI37','KN','Takai',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('TARAUNI38','KN','Tarauni',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('TOFA39','KN','Tofa',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('TSANYAWA40','KN','Tsanyawa',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('TUDUNWADA41','KN','Tudun Wada',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('UNGOGO42','KN','Ungogo',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('WARAWA43','KN','Warawa',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('WUDIL44','KN','Wudil',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('BAKORI01','KT','Bakori',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('BATAGARAWA02','KT','Batagarawa',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('BATSARI03','KT','Batsari',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('BAURE04','KT','Baure',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('BINDAWA05','KT','Bindawa',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('CHARANCHI06','KT','Charanchi',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('DANDUME07','KT','Dandume',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('DANJA08','KT','Danja',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('DANMUSA09','KT','Dan Musa',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('DAURA10','KT','Daura',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('DUTSI11','KT','Dutsi',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('DUTSINMA12','KT','Dutsin Ma',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('FASKARI13','KT','Faskari',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('FUNTUA14','KT','Funtua',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('INGAWA15','KT','Ingawa',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('JIBIA16','KT','Jibia',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('KAFUR17','KT','Kafur',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('KAITA18','KT','Kaita',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('KANKARA19','KT','Kankara',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('KANKIA20','KT','Kankia',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('KATSINA21','KT','Katsina',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('KURFI22','KT','Kurfi',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('KUSADA23','KT','Kusada',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('MAIADUA24','KT','Mai''Adua',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('MALUMFASHI25','KT','Malumfashi',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('MANI26','KT','Mani',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('MASHI27','KT','Mashi',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('MATAZU28','KT','Matazu',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('MUSAWA29','KT','Musawa',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('RIMI30','KT','Rimi',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('SABUWA31','KT','Sabuwa',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('SAFANA32','KT','Safana',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('SANDAMU33','KT','Sandamu',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ZANGO34','KT','Zango',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ALEIRO01','KE','Aleiro',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('AREWADANDI02','KE','Arewa Dandi',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ARGUNGU03','KE','Argungu',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('AUGIE04','KE','Augie',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('BAGUDO05','KE','Bagudo',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('BIRNINKEBB06','KE','Birnin Kebbi',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('BUNZA07','KE','Bunza',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('DANDI08','KE','Dandi',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('FAKAI09','KE','Fakai',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('GWANDU10','KE','Gwandu',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('JEGA11','KE','Jega',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('KALGO12','KE','Kalgo',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('KOKOBESSE13','KE','Koko/Besse',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('MAIYAMA14','KE','Maiyama',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('NGASKI15','KE','Ngaski',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('SAKABA16','KE','Sakaba',1,'2026-11-15 15:40:43');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('SHANGA17','KE','Shanga',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('SURU18','KE','Suru',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('DANKOWASAG19','KE','Danko/Wasagu',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('YAURI20','KE','Yauri',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ZURU21','KE','Zuru',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ADAVI01','KO','Adavi',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('AJAOKUTA02','KO','Ajaokuta',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ANKPA03','KO','Ankpa',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('BASSA04','KO','Bassa',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('DEKINA05','KO','Dekina',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IBAJI06','KO','Ibaji',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IDAH07','KO','Idah',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IGALAMELAO08','KO','Igalamela-Odolu',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IJUMU09','KO','Ijumu',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('KABBABUNU10','KO','Kabba/Bunu',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('KOGI11','KO','Kogi',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('LOKOJA12','KO','Lokoja',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('MOPAMURO13','KO','Mopa-Muro',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OFU14','KO','Ofu',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OGORIMAGON15','KO','Ogori/Magongo',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OKEHI16','KO','Okehi',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OKENE17','KO','Okene',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OLAMABORO18','KO','Olamaboro',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OMALA19','KO','Omala',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('YAGBAEAST20','KO','Yagba East',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('YAGBAWEST21','KO','Yagba West',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ASA01','KW','Asa',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('BARUTEN02','KW','Baruten',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('EDU03','KW','Edu',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('EKITI04','KW','Ekiti',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IFELODUN05','KW','Ifelodun',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ILORINEAST06','KW','Ilorin East',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ILORINSOUT07','KW','Ilorin South',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ILORINWEST08','KW','Ilorin West',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IREPODUN09','KW','Irepodun',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ISIN10','KW','Isin',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('KAIAMA11','KW','Kaiama',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('MORO12','KW','Moro',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OFFA13','KW','Offa',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OKEERO14','KW','Oke Ero',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OYUN15','KW','Oyun',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('PATEGI16','KW','Pategi',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('AGEGE01','LA','Agege',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('AJEROMIIFE02','LA','Ajeromi-Ifelodun',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ALIMOSHO03','LA','Alimosho',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('AMUWOODOFI04','LA','Amuwo-Odofin',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('APAPA05','LA','Apapa',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('BADAGRY06','LA','Badagry',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('EPE07','LA','Epe',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ETIOSA08','LA','Eti-Osa',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IBEJULEKKI09','LA','Ibeju-Lekki',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IFAKOIJAIY10','LA','Ifako-Ijaiye',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IKEJA11','LA','Ikeja',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IKORODU12','LA','Ikorodu',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('KOSOFE13','LA','Kosofe',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('LAGOSISLAN14','LA','Lagos Island',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('LAGOSMAINL15','LA','Lagos Mainland',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('MUSHIN16','LA','Mushin',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OJO17','LA','Ojo',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OSHODIISOL18','LA','Oshodi-Isolo',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('SHOMOLU19','LA','Shomolu',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('SURULERE20','LA','Surulere',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('AKWANGA01','NA','Akwanga',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('AWE02','NA','Awe',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('DOMA03','NA','Doma',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('KARU04','NA','Karu',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('KEANA05','NA','Keana',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('KEFFI06','NA','Keffi',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('KOKONA07','NA','Kokona',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('LAFIA08','NA','Lafia',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('NASARAWA09','NA','Nasarawa',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('NASARAWAEG10','NA','Nasarawa Egon',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OBI11','NA','Obi',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('TOTO12','NA','Toto',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('WAMBA13','NA','Wamba',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('AGAIE01','NI','Agaie',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('AGWARA02','NI','Agwara',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('BIDA03','NI','Bida',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('BORGU04','NI','Borgu',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('BOSSO05','NI','Bosso',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('CHANCHAGA06','NI','Chanchaga',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('EDATI07','NI','Edati',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('GBAKO08','NI','Gbako',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('GURARA09','NI','Gurara',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('KATCHA10','NI','Katcha',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('KONTAGORA11','NI','Kontagora',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('LAPAI12','NI','Lapai',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('LAVUN13','NI','Lavun',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('MAGAMA14','NI','Magama',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('MARIGA15','NI','Mariga',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('MASHEGU16','NI','Mashegu',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('MOKWA17','NI','Mokwa',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('MOYA18','NI','Moya',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('PAIKORO19','NI','Paikoro',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('RAFI20','NI','Rafi',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('RIJAU21','NI','Rijau',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('SHIRORO22','NI','Shiroro',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('SULEJA23','NI','Suleja',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('TAFA24','NI','Tafa',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('WUSHISHI25','NI','Wushishi',1,'2026-11-15 15:40:48');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ABEOKUTANO01','OG','Abeokuta North',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ABEOKUTASO02','OG','Abeokuta South',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ADOODOOTA03','OG','Ado-Odo/Ota',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('EWEKORO04','OG','Ewekoro',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IFO05','OG','Ifo',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IJEBUEAST06','OG','Ijebu East',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IJEBUNORTH07','OG','Ijebu North',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IJEBUNORTH08','OG','Ijebu North East',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IJEBUODE09','OG','Ijebu Ode',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IKENNE10','OG','Ikenne',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IMEKOAFON11','OG','Imeko Afon',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IPOKIA12','OG','Ipokia',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OBAFEMIOWO13','OG','Obafemi Owode',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ODEDA14','OG','Odeda',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ODOGBOLU15','OG','Odogbolu',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OGUNWATERS16','OG','Ogun Waterside',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('REMONORTH17','OG','Remo North',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('SHAGAMU18','OG','Shagamu',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('YEWANORTH19','OG','Yewa North',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('YEWASOUTH20','OG','Yewa South',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('AKOKONORTH01','ON','Akoko North-East',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('AKOKONORTH02','ON','Akoko North-West',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('AKOKOSOUTH03','ON','Akoko South-East',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('AKOKOSOUTH04','ON','Akoko South-West',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('AKURENORTH05','ON','Akure North',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('AKURESOUTH06','ON','Akure South',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ESEODO07','ON','Ese Odo',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IDANRE08','ON','Idanre',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IFEDORE09','ON','Ifedore',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ILAJE10','ON','Ilaje',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ILEOLUJIOK11','ON','Ile Oluji/Okeigbo',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IRELE12','ON','Irele',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ODIGBO13','ON','Odigbo',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OKITIPUPA14','ON','Okitipupa',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ONDOEAST15','ON','Ondo East',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ONDOWEST16','ON','Ondo West',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OSE17','ON','Ose',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OWO18','ON','Owo',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ATAKUNMOSA01','OS','Atakunmosa East',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ATAKUNMOSA02','OS','Atakunmosa West',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('AIYEDAADE03','OS','Aiyedaade',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('AIYEDIRE04','OS','Aiyedire',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('BOLUWADURO05','OS','Boluwaduro',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('BORIPE06','OS','Boripe',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('EDENORTH07','OS','Ede North',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('EDESOUTH08','OS','Ede South',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IFECENTRAL09','OS','Ife Central',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IFEEAST10','OS','Ife East',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IFENORTH11','OS','Ife North',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IFESOUTH12','OS','Ife South',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('EGBEDORE13','OS','Egbedore',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('EJIGBO14','OS','Ejigbo',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IFEDAYO15','OS','Ifedayo',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IFELODUN16','OS','Ifelodun',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ILA17','OS','Ila',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ILESAEAST18','OS','Ilesa East',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ILESAWEST19','OS','Ilesa West',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IREPODUN20','OS','Irepodun',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IREWOLE21','OS','Irewole',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ISOKAN22','OS','Isokan',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IWO23','OS','Iwo',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OBOKUN24','OS','Obokun',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ODOOTIN25','OS','Odo Otin',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OLAOLUWA26','OS','Ola Oluwa',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OLORUNDA27','OS','Olorunda',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ORIADE28','OS','Oriade',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OROLU29','OS','Orolu',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OSOGBO30','OS','Osogbo',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('AFIJIO01','OY','Afijio',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('AKINYELE02','OY','Akinyele',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ATIBA03','OY','Atiba',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ATISBO04','OY','Atisbo',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('EGBEDA05','OY','Egbeda',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IBADANNORT06','OY','Ibadan North',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IBADANNORT07','OY','Ibadan North-East',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IBADANNORT08','OY','Ibadan North-West',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IBADANSOUT09','OY','Ibadan South-East',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IBADANSOUT10','OY','Ibadan South-West',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IBARAPACEN11','OY','Ibarapa Central',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IBARAPAEAS12','OY','Ibarapa East',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IBARAPANOR13','OY','Ibarapa North',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IDO14','OY','Ido',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IREPO15','OY','Irepo',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ISEYIN16','OY','Iseyin',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ITESIWAJU17','OY','Itesiwaju',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IWAJOWA18','OY','Iwajowa',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('KAJOLA19','OY','Kajola',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('LAGELU20','OY','Lagelu',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OGBOMOSHON21','OY','Ogbomosho North',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OGBOMOSHOS22','OY','Ogbomosho South',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OGOOLUWA23','OY','Ogo Oluwa',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OLORUNSOGO24','OY','Olorunsogo',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OLUYOLE25','OY','Oluyole',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ONAARA26','OY','Ona Ara',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ORELOPE27','OY','Orelope',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ORIIRE28','OY','Ori Ire',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OYOEAST29','OY','Oyo East',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OYOWEST30','OY','Oyo West',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('SAKIEAST31','OY','Saki East',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('SAKIWEST32','OY','Saki West',1,'2026-11-15 15:40:57');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('SURULERE33','OY','Surulere',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('BARKINLADI01','PL','Barkin Ladi',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('BASSA02','PL','Bassa',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('BOKKOS03','PL','Bokkos',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('JOSEAST04','PL','Jos East',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('JOSNORTH05','PL','Jos North',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('JOSSOUTH06','PL','Jos South',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('KANAM07','PL','Kanam',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('KANKE08','PL','Kanke',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('LANGTANGNO09','PL','Langtang North',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('LANGTANGSO10','PL','Langtang South',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('MANGU11','PL','Mangu',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('MIKANG12','PL','Mikang',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('PANKSHIN13','PL','Pankshin',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('QUAANPAN14','PL','Qua''an Pan',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('RIYOM15','PL','Riyom',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('SHENDAM16','PL','Shendam',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('WASE17','PL','Wase',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ABUAODUAL01','RI','Abua/Odual',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('AHOADAEAST02','RI','Ahoada East',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('AHOADAWEST03','RI','Ahoada West',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('AKUKUTORU04','RI','Akuku-Toru',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ANDONI05','RI','Andoni',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ASARITORU06','RI','Asari-Toru',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('BONNY07','RI','Bonny',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('DEGEMA08','RI','Degema',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ELEME09','RI','Eleme',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('EMUOHA10','RI','Emuoha',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ETCHE11','RI','Etche',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('GOKANA12','RI','Gokana',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IKWERRE13','RI','Ikwerre',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('KHANA14','RI','Khana',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OBIOAKPOR15','RI','Obio/Akpor',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OGBAEGBEMA16','RI','Ogba/Egbema/Ndoni',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OGUBOLO17','RI','Ogu/Bolo',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OKRIKA18','RI','Okrika',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OMUMA19','RI','Omuma',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OPOBONKORO20','RI','Opobo/Nkoro',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('OYIGBO21','RI','Oyigbo',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('PORTHARCOU22','RI','Port Harcourt',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('TAI23','RI','Tai',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('BINJI01','SO','Binji',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('BODINGA02','SO','Bodinga',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('DANGESHUNI03','SO','Dange Shuni',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('GADA04','SO','Gada',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('GORONYO05','SO','Goronyo',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('GUDU06','SO','Gudu',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('GWADABAWA07','SO','Gwadabawa',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ILLELA08','SO','Illela',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ISA09','SO','Isa',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('KEBBE10','SO','Kebbe',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('KWARE11','SO','Kware',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('RABAH12','SO','Rabah',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('SABONBIRNI13','SO','Sabon Birni',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('SHAGARI14','SO','Shagari',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('SILAME15','SO','Silame',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('SOKOTONORT16','SO','Sokoto North',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('SOKOTOSOUT17','SO','Sokoto South',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('TAMBUWAL18','SO','Tambuwal',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('TANGAZA19','SO','Tangaza',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('TURETA20','SO','Tureta',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('WAMAKO21','SO','Wamako',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('WURNO22','SO','Wurno',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('YABO23','SO','Yabo',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ARDOKOLA01','TA','Ardo Kola',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('BALI02','TA','Bali',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('DONGA03','TA','Donga',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('GASHAKA04','TA','Gashaka',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('GASSOL05','TA','Gassol',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('IBI06','TA','Ibi',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('JALINGO07','TA','Jalingo',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('KARIMLAMID08','TA','Karim Lamido',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('KURMI09','TA','Kurmi',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('LAU10','TA','Lau',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('SARDAUNA11','TA','Sardauna',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('TAKUM12','TA','Takum',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('USSA13','TA','Ussa',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('WUKARI14','TA','Wukari',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('YORRO15','TA','Yorro',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ZING16','TA','Zing',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('BADE01','YO','Bade',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('BURSARI02','YO','Bursari',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('DAMATURU03','YO','Damaturu',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('FIKA04','YO','Fika',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('FUNE05','YO','Fune',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('GEIDAM06','YO','Geidam',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('GUJBA07','YO','Gujba',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('GULANI08','YO','Gulani',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('JAKUSKO09','YO','Jakusko',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('KARASUWA10','YO','Karasuwa',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('MACHINA11','YO','Machina',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('NANGERE12','YO','Nangere',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('NGURU13','YO','Nguru',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('POTISKUM14','YO','Potiskum',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('TARMUWA15','YO','Tarmuwa',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('YUNUSARI16','YO','Yunusari',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('YUSUFARI17','YO','Yusufari',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ANKA01','ZA','Anka',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('BAKURA02','ZA','Bakura',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('BIRNINMAGA03','ZA','Birnin Magaji/Kiyaw',1,'2026-11-15 15:41:09');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('BUKKUYUM04','ZA','Bukkuyum',1,'2026-11-15 15:41:13');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('BUNGUDU05','ZA','Bungudu',1,'2026-11-15 15:41:13');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('GUMMI06','ZA','Gummi',1,'2026-11-15 15:41:13');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('GUSAU07','ZA','Gusau',1,'2026-11-15 15:41:13');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ISA08','ZA','Isa',1,'2026-11-15 15:41:13');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('KAURANAMOD09','ZA','Kaura Namoda',1,'2026-11-15 15:41:13');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('MARADUN10','ZA','Maradun',1,'2026-11-15 15:41:13');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('MARU11','ZA','Maru',1,'2026-11-15 15:41:13');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('SHINKAFI12','ZA','Shinkafi',1,'2026-11-15 15:41:13');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('TALATAMAFA13','ZA','Talata Mafara',1,'2026-11-15 15:41:13');
INSERT INTO "lgas" ("code","state_code","name","is_active","created_at") VALUES('ZURMI14','ZA','Zurmi',1,'2026-11-15 15:41:13');
CREATE TABLE `polling_units` (
	`code` text NOT NULL,
	`state_code` text NOT NULL,
	`lga_code` text NOT NULL,
	`ward_code` text NOT NULL,
	`name` text NOT NULL,
	`delimitation_code` text,
	`location_description` text,
	`latitude` real,
	`longitude` real,
	`is_active` integer DEFAULT 1 NOT NULL,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	PRIMARY KEY(`state_code`, `lga_code`, `ward_code`, `code`)
);
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','FC','ABAJI01','01','PU 001 - Primary School / Civic Center, Ward 01 (Abaji)','FC-ABA-01-001','Centrally located polling unit 001 in Ward 01 (Abaji)',9.0765,7.3986,1,'2026-11-15 15:41:18');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','FC','ABAJI01','01','PU 002 - Primary School / Civic Center, Ward 01 (Abaji)','FC-ABA-01-002','Centrally located polling unit 002 in Ward 01 (Abaji)',9.0765,7.3986,1,'2026-11-15 15:41:18');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','FC','ABAJI01','02','PU 001 - Primary School / Civic Center, Ward 02 (Abaji)','FC-ABA-02-001','Centrally located polling unit 001 in Ward 02 (Abaji)',9.0765,7.3986,1,'2026-11-15 15:41:18');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','FC','ABAJI01','02','PU 002 - Primary School / Civic Center, Ward 02 (Abaji)','FC-ABA-02-002','Centrally located polling unit 002 in Ward 02 (Abaji)',9.0765,7.3986,1,'2026-11-15 15:41:18');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','FC','ABAJI01','03','PU 001 - Primary School / Civic Center, Ward 03 (Abaji)','FC-ABA-03-001','Centrally located polling unit 001 in Ward 03 (Abaji)',9.0765,7.3986,1,'2026-11-15 15:41:18');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','FC','ABAJI01','03','PU 002 - Primary School / Civic Center, Ward 03 (Abaji)','FC-ABA-03-002','Centrally located polling unit 002 in Ward 03 (Abaji)',9.0765,7.3986,1,'2026-11-15 15:41:18');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','FC','ABUJAMUNIC02','01','PU 001 - Primary School / Civic Center, Ward 01 (Abuja Municipal)','FC-ABU-01-001','Centrally located polling unit 001 in Ward 01 (Abuja Municipal)',9.0765,7.3986,1,'2026-11-15 15:41:18');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','FC','ABUJAMUNIC02','01','PU 002 - Primary School / Civic Center, Ward 01 (Abuja Municipal)','FC-ABU-01-002','Centrally located polling unit 002 in Ward 01 (Abuja Municipal)',9.0765,7.3986,1,'2026-11-15 15:41:18');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','FC','ABUJAMUNIC02','02','PU 001 - Primary School / Civic Center, Ward 02 (Abuja Municipal)','FC-ABU-02-001','Centrally located polling unit 001 in Ward 02 (Abuja Municipal)',9.0765,7.3986,1,'2026-11-15 15:41:18');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','FC','ABUJAMUNIC02','02','PU 002 - Primary School / Civic Center, Ward 02 (Abuja Municipal)','FC-ABU-02-002','Centrally located polling unit 002 in Ward 02 (Abuja Municipal)',9.0765,7.3986,1,'2026-11-15 15:41:18');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','FC','ABUJAMUNIC02','03','PU 001 - Primary School / Civic Center, Ward 03 (Abuja Municipal)','FC-ABU-03-001','Centrally located polling unit 001 in Ward 03 (Abuja Municipal)',9.0765,7.3986,1,'2026-11-15 15:41:18');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','FC','ABUJAMUNIC02','03','PU 002 - Primary School / Civic Center, Ward 03 (Abuja Municipal)','FC-ABU-03-002','Centrally located polling unit 002 in Ward 03 (Abuja Municipal)',9.0765,7.3986,1,'2026-11-15 15:41:18');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','FC','BWARI03','01','PU 001 - Primary School / Civic Center, Ward 01 (Bwari)','FC-BWA-01-001','Centrally located polling unit 001 in Ward 01 (Bwari)',9.0765,7.3986,1,'2026-11-15 15:41:18');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','FC','BWARI03','01','PU 002 - Primary School / Civic Center, Ward 01 (Bwari)','FC-BWA-01-002','Centrally located polling unit 002 in Ward 01 (Bwari)',9.0765,7.3986,1,'2026-11-15 15:41:18');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','FC','BWARI03','02','PU 001 - Primary School / Civic Center, Ward 02 (Bwari)','FC-BWA-02-001','Centrally located polling unit 001 in Ward 02 (Bwari)',9.0765,7.3986,1,'2026-11-15 15:41:18');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','FC','BWARI03','02','PU 002 - Primary School / Civic Center, Ward 02 (Bwari)','FC-BWA-02-002','Centrally located polling unit 002 in Ward 02 (Bwari)',9.0765,7.3986,1,'2026-11-15 15:41:18');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','FC','BWARI03','03','PU 001 - Primary School / Civic Center, Ward 03 (Bwari)','FC-BWA-03-001','Centrally located polling unit 001 in Ward 03 (Bwari)',9.0765,7.3986,1,'2026-11-15 15:41:18');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','FC','BWARI03','03','PU 002 - Primary School / Civic Center, Ward 03 (Bwari)','FC-BWA-03-002','Centrally located polling unit 002 in Ward 03 (Bwari)',9.0765,7.3986,1,'2026-11-15 15:41:18');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','FC','GWAGWALADA04','01','PU 001 - Primary School / Civic Center, Ward 01 (Gwagwalada)','FC-GWA-01-001','Centrally located polling unit 001 in Ward 01 (Gwagwalada)',9.0765,7.3986,1,'2026-11-15 15:41:18');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','FC','GWAGWALADA04','01','PU 002 - Primary School / Civic Center, Ward 01 (Gwagwalada)','FC-GWA-01-002','Centrally located polling unit 002 in Ward 01 (Gwagwalada)',9.0765,7.3986,1,'2026-11-15 15:41:18');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','FC','GWAGWALADA04','02','PU 001 - Primary School / Civic Center, Ward 02 (Gwagwalada)','FC-GWA-02-001','Centrally located polling unit 001 in Ward 02 (Gwagwalada)',9.0765,7.3986,1,'2026-11-15 15:41:18');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','FC','GWAGWALADA04','02','PU 002 - Primary School / Civic Center, Ward 02 (Gwagwalada)','FC-GWA-02-002','Centrally located polling unit 002 in Ward 02 (Gwagwalada)',9.0765,7.3986,1,'2026-11-15 15:41:18');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','FC','GWAGWALADA04','03','PU 001 - Primary School / Civic Center, Ward 03 (Gwagwalada)','FC-GWA-03-001','Centrally located polling unit 001 in Ward 03 (Gwagwalada)',9.0765,7.3986,1,'2026-11-15 15:41:18');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','FC','GWAGWALADA04','03','PU 002 - Primary School / Civic Center, Ward 03 (Gwagwalada)','FC-GWA-03-002','Centrally located polling unit 002 in Ward 03 (Gwagwalada)',9.0765,7.3986,1,'2026-11-15 15:41:18');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','FC','KUJE05','01','PU 001 - Primary School / Civic Center, Ward 01 (Kuje)','FC-KUJ-01-001','Centrally located polling unit 001 in Ward 01 (Kuje)',9.0765,7.3986,1,'2026-11-15 15:41:18');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','FC','KUJE05','01','PU 002 - Primary School / Civic Center, Ward 01 (Kuje)','FC-KUJ-01-002','Centrally located polling unit 002 in Ward 01 (Kuje)',9.0765,7.3986,1,'2026-11-15 15:41:18');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','FC','KUJE05','02','PU 001 - Primary School / Civic Center, Ward 02 (Kuje)','FC-KUJ-02-001','Centrally located polling unit 001 in Ward 02 (Kuje)',9.0765,7.3986,1,'2026-11-15 15:41:18');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','FC','KUJE05','02','PU 002 - Primary School / Civic Center, Ward 02 (Kuje)','FC-KUJ-02-002','Centrally located polling unit 002 in Ward 02 (Kuje)',9.0765,7.3986,1,'2026-11-15 15:41:18');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','FC','KUJE05','03','PU 001 - Primary School / Civic Center, Ward 03 (Kuje)','FC-KUJ-03-001','Centrally located polling unit 001 in Ward 03 (Kuje)',9.0765,7.3986,1,'2026-11-15 15:41:18');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','FC','KUJE05','03','PU 002 - Primary School / Civic Center, Ward 03 (Kuje)','FC-KUJ-03-002','Centrally located polling unit 002 in Ward 03 (Kuje)',9.0765,7.3986,1,'2026-11-15 15:41:18');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','FC','KWALI06','01','PU 001 - Primary School / Civic Center, Ward 01 (Kwali)','FC-KWA-01-001','Centrally located polling unit 001 in Ward 01 (Kwali)',9.0765,7.3986,1,'2026-11-15 15:41:18');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','FC','KWALI06','01','PU 002 - Primary School / Civic Center, Ward 01 (Kwali)','FC-KWA-01-002','Centrally located polling unit 002 in Ward 01 (Kwali)',9.0765,7.3986,1,'2026-11-15 15:41:18');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','FC','KWALI06','02','PU 001 - Primary School / Civic Center, Ward 02 (Kwali)','FC-KWA-02-001','Centrally located polling unit 001 in Ward 02 (Kwali)',9.0765,7.3986,1,'2026-11-15 15:41:18');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','FC','KWALI06','02','PU 002 - Primary School / Civic Center, Ward 02 (Kwali)','FC-KWA-02-002','Centrally located polling unit 002 in Ward 02 (Kwali)',9.0765,7.3986,1,'2026-11-15 15:41:18');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','FC','KWALI06','03','PU 001 - Primary School / Civic Center, Ward 03 (Kwali)','FC-KWA-03-001','Centrally located polling unit 001 in Ward 03 (Kwali)',9.0765,7.3986,1,'2026-11-15 15:41:18');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','FC','KWALI06','03','PU 002 - Primary School / Civic Center, Ward 03 (Kwali)','FC-KWA-03-002','Centrally located polling unit 002 in Ward 03 (Kwali)',9.0765,7.3986,1,'2026-11-15 15:41:18');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','KN','AJINGI01','01','PU 001 - Primary School / Civic Center, Ward 01 (Ajingi)','KN-AJI-01-001','Centrally located polling unit 001 in Ward 01 (Ajingi)',11.9964,8.5167,1,'2026-11-15 15:41:18');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','KN','AJINGI01','01','PU 002 - Primary School / Civic Center, Ward 01 (Ajingi)','KN-AJI-01-002','Centrally located polling unit 002 in Ward 01 (Ajingi)',11.9964,8.5167,1,'2026-11-15 15:41:18');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','KN','ALBASU02','01','PU 001 - Primary School / Civic Center, Ward 01 (Albasu)','KN-ALB-01-001','Centrally located polling unit 001 in Ward 01 (Albasu)',11.9964,8.5167,1,'2026-11-15 15:41:18');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','KN','ALBASU02','01','PU 002 - Primary School / Civic Center, Ward 01 (Albasu)','KN-ALB-01-002','Centrally located polling unit 002 in Ward 01 (Albasu)',11.9964,8.5167,1,'2026-11-15 15:41:18');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','KN','BAGWAI03','01','PU 001 - Primary School / Civic Center, Ward 01 (Bagwai)','KN-BAG-01-001','Centrally located polling unit 001 in Ward 01 (Bagwai)',11.9964,8.5167,1,'2026-11-15 15:41:18');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','KN','BAGWAI03','01','PU 002 - Primary School / Civic Center, Ward 01 (Bagwai)','KN-BAG-01-002','Centrally located polling unit 002 in Ward 01 (Bagwai)',11.9964,8.5167,1,'2026-11-15 15:41:18');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','KN','BEBEJI04','01','PU 001 - Primary School / Civic Center, Ward 01 (Bebeji)','KN-BEB-01-001','Centrally located polling unit 001 in Ward 01 (Bebeji)',11.9964,8.5167,1,'2026-11-15 15:41:18');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','KN','BEBEJI04','01','PU 002 - Primary School / Civic Center, Ward 01 (Bebeji)','KN-BEB-01-002','Centrally located polling unit 002 in Ward 01 (Bebeji)',11.9964,8.5167,1,'2026-11-15 15:41:18');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','KN','BICHI05','01','PU 001 - Primary School / Civic Center, Ward 01 (Bichi)','KN-BIC-01-001','Centrally located polling unit 001 in Ward 01 (Bichi)',11.9964,8.5167,1,'2026-11-15 15:41:18');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','KN','BICHI05','01','PU 002 - Primary School / Civic Center, Ward 01 (Bichi)','KN-BIC-01-002','Centrally located polling unit 002 in Ward 01 (Bichi)',11.9964,8.5167,1,'2026-11-15 15:41:18');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','KN','BUNKURE06','01','PU 001 - Primary School / Civic Center, Ward 01 (Bunkure)','KN-BUN-01-001','Centrally located polling unit 001 in Ward 01 (Bunkure)',11.9964,8.5167,1,'2026-11-15 15:41:18');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','KN','BUNKURE06','01','PU 002 - Primary School / Civic Center, Ward 01 (Bunkure)','KN-BUN-01-002','Centrally located polling unit 002 in Ward 01 (Bunkure)',11.9964,8.5167,1,'2026-11-15 15:41:18');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','KN','DALA07','01','PU 001 - Primary School / Civic Center, Ward 01 (Dala)','KN-DAL-01-001','Centrally located polling unit 001 in Ward 01 (Dala)',11.9964,8.5167,1,'2026-11-15 15:41:18');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','KN','DALA07','01','PU 002 - Primary School / Civic Center, Ward 01 (Dala)','KN-DAL-01-002','Centrally located polling unit 002 in Ward 01 (Dala)',11.9964,8.5167,1,'2026-11-15 15:41:18');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','KN','DAMBATTA08','01','PU 001 - Primary School / Civic Center, Ward 01 (Dambatta)','KN-DAM-01-001','Centrally located polling unit 001 in Ward 01 (Dambatta)',11.9964,8.5167,1,'2026-11-15 15:41:18');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','KN','DAMBATTA08','01','PU 002 - Primary School / Civic Center, Ward 01 (Dambatta)','KN-DAM-01-002','Centrally located polling unit 002 in Ward 01 (Dambatta)',11.9964,8.5167,1,'2026-11-15 15:41:18');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','KN','DAWAKINTOF10','01','PU 001 - Primary School / Civic Center, Ward 01 (Dawakin Tofa)','KN-DAW-01-001','Centrally located polling unit 001 in Ward 01 (Dawakin Tofa)',11.9964,8.5167,1,'2026-11-15 15:41:18');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','KN','DAWAKINTOF10','01','PU 002 - Primary School / Civic Center, Ward 01 (Dawakin Tofa)','KN-DAW-01-002','Centrally located polling unit 002 in Ward 01 (Dawakin Tofa)',11.9964,8.5167,1,'2026-11-15 15:41:18');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','KN','DOGUWA11','01','PU 001 - Primary School / Civic Center, Ward 01 (Doguwa)','KN-DOG-01-001','Centrally located polling unit 001 in Ward 01 (Doguwa)',11.9964,8.5167,1,'2026-11-15 15:41:18');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','KN','DOGUWA11','01','PU 002 - Primary School / Civic Center, Ward 01 (Doguwa)','KN-DOG-01-002','Centrally located polling unit 002 in Ward 01 (Doguwa)',11.9964,8.5167,1,'2026-11-15 15:41:18');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','KN','FAGGE12','01','PU 001 - Primary School / Civic Center, Ward 01 (Fagge)','KN-FAG-01-001','Centrally located polling unit 001 in Ward 01 (Fagge)',11.9964,8.5167,1,'2026-11-15 15:41:18');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','KN','FAGGE12','01','PU 002 - Primary School / Civic Center, Ward 01 (Fagge)','KN-FAG-01-002','Centrally located polling unit 002 in Ward 01 (Fagge)',11.9964,8.5167,1,'2026-11-15 15:41:18');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','KN','GABASAWA13','01','PU 001 - Primary School / Civic Center, Ward 01 (Gabasawa)','KN-GAB-01-001','Centrally located polling unit 001 in Ward 01 (Gabasawa)',11.9964,8.5167,1,'2026-11-15 15:41:18');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','KN','GABASAWA13','01','PU 002 - Primary School / Civic Center, Ward 01 (Gabasawa)','KN-GAB-01-002','Centrally located polling unit 002 in Ward 01 (Gabasawa)',11.9964,8.5167,1,'2026-11-15 15:41:18');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','KN','GARUNMALLA15','01','PU 001 - Primary School / Civic Center, Ward 01 (Garun Mallam)','KN-GAR-01-001','Centrally located polling unit 001 in Ward 01 (Garun Mallam)',11.9964,8.5167,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','KN','GARUNMALLA15','01','PU 002 - Primary School / Civic Center, Ward 01 (Garun Mallam)','KN-GAR-01-002','Centrally located polling unit 002 in Ward 01 (Garun Mallam)',11.9964,8.5167,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','KN','GAYA16','01','PU 001 - Primary School / Civic Center, Ward 01 (Gaya)','KN-GAY-01-001','Centrally located polling unit 001 in Ward 01 (Gaya)',11.9964,8.5167,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','KN','GAYA16','01','PU 002 - Primary School / Civic Center, Ward 01 (Gaya)','KN-GAY-01-002','Centrally located polling unit 002 in Ward 01 (Gaya)',11.9964,8.5167,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','KN','GEZAWA17','01','PU 001 - Primary School / Civic Center, Ward 01 (Gezawa)','KN-GEZ-01-001','Centrally located polling unit 001 in Ward 01 (Gezawa)',11.9964,8.5167,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','KN','GEZAWA17','01','PU 002 - Primary School / Civic Center, Ward 01 (Gezawa)','KN-GEZ-01-002','Centrally located polling unit 002 in Ward 01 (Gezawa)',11.9964,8.5167,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','KN','GWARZO19','01','PU 001 - Primary School / Civic Center, Ward 01 (Gwarzo)','KN-GWA-01-001','Centrally located polling unit 001 in Ward 01 (Gwarzo)',11.9964,8.5167,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','KN','GWARZO19','01','PU 002 - Primary School / Civic Center, Ward 01 (Gwarzo)','KN-GWA-01-002','Centrally located polling unit 002 in Ward 01 (Gwarzo)',11.9964,8.5167,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','KN','KABO20','01','PU 001 - Primary School / Civic Center, Ward 01 (Kabo)','KN-KAB-01-001','Centrally located polling unit 001 in Ward 01 (Kabo)',11.9964,8.5167,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','KN','KABO20','01','PU 002 - Primary School / Civic Center, Ward 01 (Kabo)','KN-KAB-01-002','Centrally located polling unit 002 in Ward 01 (Kabo)',11.9964,8.5167,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','KN','KANOMUNICI21','01','PU 001 - Primary School / Civic Center, Ward 01 (Kano Municipal)','KN-KAN-01-001','Centrally located polling unit 001 in Ward 01 (Kano Municipal)',11.9964,8.5167,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','KN','KANOMUNICI21','01','PU 002 - Primary School / Civic Center, Ward 01 (Kano Municipal)','KN-KAN-01-002','Centrally located polling unit 002 in Ward 01 (Kano Municipal)',11.9964,8.5167,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','KN','KARAYE22','01','PU 001 - Primary School / Civic Center, Ward 01 (Karaye)','KN-KAR-01-001','Centrally located polling unit 001 in Ward 01 (Karaye)',11.9964,8.5167,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','KN','KARAYE22','01','PU 002 - Primary School / Civic Center, Ward 01 (Karaye)','KN-KAR-01-002','Centrally located polling unit 002 in Ward 01 (Karaye)',11.9964,8.5167,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','KN','KIBIYA23','01','PU 001 - Primary School / Civic Center, Ward 01 (Kibiya)','KN-KIB-01-001','Centrally located polling unit 001 in Ward 01 (Kibiya)',11.9964,8.5167,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','KN','KIBIYA23','01','PU 002 - Primary School / Civic Center, Ward 01 (Kibiya)','KN-KIB-01-002','Centrally located polling unit 002 in Ward 01 (Kibiya)',11.9964,8.5167,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','KN','KIRU24','01','PU 001 - Primary School / Civic Center, Ward 01 (Kiru)','KN-KIR-01-001','Centrally located polling unit 001 in Ward 01 (Kiru)',11.9964,8.5167,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','KN','KIRU24','01','PU 002 - Primary School / Civic Center, Ward 01 (Kiru)','KN-KIR-01-002','Centrally located polling unit 002 in Ward 01 (Kiru)',11.9964,8.5167,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','KN','KUMBOTSO25','01','PU 001 - Primary School / Civic Center, Ward 01 (Kumbotso)','KN-KUM-01-001','Centrally located polling unit 001 in Ward 01 (Kumbotso)',11.9964,8.5167,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','KN','KUMBOTSO25','01','PU 002 - Primary School / Civic Center, Ward 01 (Kumbotso)','KN-KUM-01-002','Centrally located polling unit 002 in Ward 01 (Kumbotso)',11.9964,8.5167,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','KN','KUNCHI26','01','PU 001 - Primary School / Civic Center, Ward 01 (Kunchi)','KN-KUN-01-001','Centrally located polling unit 001 in Ward 01 (Kunchi)',11.9964,8.5167,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','KN','KUNCHI26','01','PU 002 - Primary School / Civic Center, Ward 01 (Kunchi)','KN-KUN-01-002','Centrally located polling unit 002 in Ward 01 (Kunchi)',11.9964,8.5167,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','KN','KURA27','01','PU 001 - Primary School / Civic Center, Ward 01 (Kura)','KN-KUR-01-001','Centrally located polling unit 001 in Ward 01 (Kura)',11.9964,8.5167,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','KN','KURA27','01','PU 002 - Primary School / Civic Center, Ward 01 (Kura)','KN-KUR-01-002','Centrally located polling unit 002 in Ward 01 (Kura)',11.9964,8.5167,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','KN','MADOBI28','01','PU 001 - Primary School / Civic Center, Ward 01 (Madobi)','KN-MAD-01-001','Centrally located polling unit 001 in Ward 01 (Madobi)',11.9964,8.5167,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','KN','MADOBI28','01','PU 002 - Primary School / Civic Center, Ward 01 (Madobi)','KN-MAD-01-002','Centrally located polling unit 002 in Ward 01 (Madobi)',11.9964,8.5167,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','KN','MAKODA29','01','PU 001 - Primary School / Civic Center, Ward 01 (Makoda)','KN-MAK-01-001','Centrally located polling unit 001 in Ward 01 (Makoda)',11.9964,8.5167,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','KN','MAKODA29','01','PU 002 - Primary School / Civic Center, Ward 01 (Makoda)','KN-MAK-01-002','Centrally located polling unit 002 in Ward 01 (Makoda)',11.9964,8.5167,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','KN','MINJIBIR30','01','PU 001 - Primary School / Civic Center, Ward 01 (Minjibir)','KN-MIN-01-001','Centrally located polling unit 001 in Ward 01 (Minjibir)',11.9964,8.5167,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','KN','MINJIBIR30','01','PU 002 - Primary School / Civic Center, Ward 01 (Minjibir)','KN-MIN-01-002','Centrally located polling unit 002 in Ward 01 (Minjibir)',11.9964,8.5167,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','KN','NASARAWA31','01','PU 001 - Primary School / Civic Center, Ward 01 (Nasarawa)','KN-NAS-01-001','Centrally located polling unit 001 in Ward 01 (Nasarawa)',11.9964,8.5167,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','KN','NASARAWA31','01','PU 002 - Primary School / Civic Center, Ward 01 (Nasarawa)','KN-NAS-01-002','Centrally located polling unit 002 in Ward 01 (Nasarawa)',11.9964,8.5167,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','KN','RANO32','01','PU 001 - Primary School / Civic Center, Ward 01 (Rano)','KN-RAN-01-001','Centrally located polling unit 001 in Ward 01 (Rano)',11.9964,8.5167,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','KN','RANO32','01','PU 002 - Primary School / Civic Center, Ward 01 (Rano)','KN-RAN-01-002','Centrally located polling unit 002 in Ward 01 (Rano)',11.9964,8.5167,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','KN','RIMINGADO33','01','PU 001 - Primary School / Civic Center, Ward 01 (Rimin Gado)','KN-RIM-01-001','Centrally located polling unit 001 in Ward 01 (Rimin Gado)',11.9964,8.5167,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','KN','RIMINGADO33','01','PU 002 - Primary School / Civic Center, Ward 01 (Rimin Gado)','KN-RIM-01-002','Centrally located polling unit 002 in Ward 01 (Rimin Gado)',11.9964,8.5167,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','KN','ROGO34','01','PU 001 - Primary School / Civic Center, Ward 01 (Rogo)','KN-ROG-01-001','Centrally located polling unit 001 in Ward 01 (Rogo)',11.9964,8.5167,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','KN','ROGO34','01','PU 002 - Primary School / Civic Center, Ward 01 (Rogo)','KN-ROG-01-002','Centrally located polling unit 002 in Ward 01 (Rogo)',11.9964,8.5167,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','KN','SHANONO35','01','PU 001 - Primary School / Civic Center, Ward 01 (Shanono)','KN-SHA-01-001','Centrally located polling unit 001 in Ward 01 (Shanono)',11.9964,8.5167,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','KN','SHANONO35','01','PU 002 - Primary School / Civic Center, Ward 01 (Shanono)','KN-SHA-01-002','Centrally located polling unit 002 in Ward 01 (Shanono)',11.9964,8.5167,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','KN','SUMAILA36','01','PU 001 - Primary School / Civic Center, Ward 01 (Sumaila)','KN-SUM-01-001','Centrally located polling unit 001 in Ward 01 (Sumaila)',11.9964,8.5167,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','KN','SUMAILA36','01','PU 002 - Primary School / Civic Center, Ward 01 (Sumaila)','KN-SUM-01-002','Centrally located polling unit 002 in Ward 01 (Sumaila)',11.9964,8.5167,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','KN','TAKAI37','01','PU 001 - Primary School / Civic Center, Ward 01 (Takai)','KN-TAK-01-001','Centrally located polling unit 001 in Ward 01 (Takai)',11.9964,8.5167,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','KN','TAKAI37','01','PU 002 - Primary School / Civic Center, Ward 01 (Takai)','KN-TAK-01-002','Centrally located polling unit 002 in Ward 01 (Takai)',11.9964,8.5167,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','KN','TARAUNI38','01','PU 001 - Primary School / Civic Center, Ward 01 (Tarauni)','KN-TAR-01-001','Centrally located polling unit 001 in Ward 01 (Tarauni)',11.9964,8.5167,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','KN','TARAUNI38','01','PU 002 - Primary School / Civic Center, Ward 01 (Tarauni)','KN-TAR-01-002','Centrally located polling unit 002 in Ward 01 (Tarauni)',11.9964,8.5167,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','KN','TOFA39','01','PU 001 - Primary School / Civic Center, Ward 01 (Tofa)','KN-TOF-01-001','Centrally located polling unit 001 in Ward 01 (Tofa)',11.9964,8.5167,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','KN','TOFA39','01','PU 002 - Primary School / Civic Center, Ward 01 (Tofa)','KN-TOF-01-002','Centrally located polling unit 002 in Ward 01 (Tofa)',11.9964,8.5167,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','KN','TSANYAWA40','01','PU 001 - Primary School / Civic Center, Ward 01 (Tsanyawa)','KN-TSA-01-001','Centrally located polling unit 001 in Ward 01 (Tsanyawa)',11.9964,8.5167,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','KN','TSANYAWA40','01','PU 002 - Primary School / Civic Center, Ward 01 (Tsanyawa)','KN-TSA-01-002','Centrally located polling unit 002 in Ward 01 (Tsanyawa)',11.9964,8.5167,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','KN','TUDUNWADA41','01','PU 001 - Primary School / Civic Center, Ward 01 (Tudun Wada)','KN-TUD-01-001','Centrally located polling unit 001 in Ward 01 (Tudun Wada)',11.9964,8.5167,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','KN','TUDUNWADA41','01','PU 002 - Primary School / Civic Center, Ward 01 (Tudun Wada)','KN-TUD-01-002','Centrally located polling unit 002 in Ward 01 (Tudun Wada)',11.9964,8.5167,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','KN','UNGOGO42','01','PU 001 - Primary School / Civic Center, Ward 01 (Ungogo)','KN-UNG-01-001','Centrally located polling unit 001 in Ward 01 (Ungogo)',11.9964,8.5167,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','KN','UNGOGO42','01','PU 002 - Primary School / Civic Center, Ward 01 (Ungogo)','KN-UNG-01-002','Centrally located polling unit 002 in Ward 01 (Ungogo)',11.9964,8.5167,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','KN','WARAWA43','01','PU 001 - Primary School / Civic Center, Ward 01 (Warawa)','KN-WAR-01-001','Centrally located polling unit 001 in Ward 01 (Warawa)',11.9964,8.5167,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','KN','WARAWA43','01','PU 002 - Primary School / Civic Center, Ward 01 (Warawa)','KN-WAR-01-002','Centrally located polling unit 002 in Ward 01 (Warawa)',11.9964,8.5167,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','KN','WUDIL44','01','PU 001 - Primary School / Civic Center, Ward 01 (Wudil)','KN-WUD-01-001','Centrally located polling unit 001 in Ward 01 (Wudil)',11.9964,8.5167,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','KN','WUDIL44','01','PU 002 - Primary School / Civic Center, Ward 01 (Wudil)','KN-WUD-01-002','Centrally located polling unit 002 in Ward 01 (Wudil)',11.9964,8.5167,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','LA','AGEGE01','01','PU 001 - Primary School / Civic Center, Ward 01 (Agege)','LA-AGE-01-001','Centrally located polling unit 001 in Ward 01 (Agege)',6.5244,3.3792,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','LA','AGEGE01','01','PU 002 - Primary School / Civic Center, Ward 01 (Agege)','LA-AGE-01-002','Centrally located polling unit 002 in Ward 01 (Agege)',6.5244,3.3792,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','LA','AGEGE01','02','PU 001 - Primary School / Civic Center, Ward 02 (Agege)','LA-AGE-02-001','Centrally located polling unit 001 in Ward 02 (Agege)',6.5244,3.3792,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','LA','AGEGE01','02','PU 002 - Primary School / Civic Center, Ward 02 (Agege)','LA-AGE-02-002','Centrally located polling unit 002 in Ward 02 (Agege)',6.5244,3.3792,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','LA','AJEROMIIFE02','01','PU 001 - Primary School / Civic Center, Ward 01 (Ajeromi-Ifelodun)','LA-AJE-01-001','Centrally located polling unit 001 in Ward 01 (Ajeromi-Ifelodun)',6.5244,3.3792,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','LA','AJEROMIIFE02','01','PU 002 - Primary School / Civic Center, Ward 01 (Ajeromi-Ifelodun)','LA-AJE-01-002','Centrally located polling unit 002 in Ward 01 (Ajeromi-Ifelodun)',6.5244,3.3792,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','LA','AJEROMIIFE02','02','PU 001 - Primary School / Civic Center, Ward 02 (Ajeromi-Ifelodun)','LA-AJE-02-001','Centrally located polling unit 001 in Ward 02 (Ajeromi-Ifelodun)',6.5244,3.3792,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','LA','AJEROMIIFE02','02','PU 002 - Primary School / Civic Center, Ward 02 (Ajeromi-Ifelodun)','LA-AJE-02-002','Centrally located polling unit 002 in Ward 02 (Ajeromi-Ifelodun)',6.5244,3.3792,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','LA','ALIMOSHO03','01','PU 001 - Primary School / Civic Center, Ward 01 (Alimosho)','LA-ALI-01-001','Centrally located polling unit 001 in Ward 01 (Alimosho)',6.5244,3.3792,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','LA','ALIMOSHO03','01','PU 002 - Primary School / Civic Center, Ward 01 (Alimosho)','LA-ALI-01-002','Centrally located polling unit 002 in Ward 01 (Alimosho)',6.5244,3.3792,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','LA','ALIMOSHO03','02','PU 001 - Primary School / Civic Center, Ward 02 (Alimosho)','LA-ALI-02-001','Centrally located polling unit 001 in Ward 02 (Alimosho)',6.5244,3.3792,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','LA','ALIMOSHO03','02','PU 002 - Primary School / Civic Center, Ward 02 (Alimosho)','LA-ALI-02-002','Centrally located polling unit 002 in Ward 02 (Alimosho)',6.5244,3.3792,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','LA','AMUWOODOFI04','01','PU 001 - Primary School / Civic Center, Ward 01 (Amuwo-Odofin)','LA-AMU-01-001','Centrally located polling unit 001 in Ward 01 (Amuwo-Odofin)',6.5244,3.3792,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','LA','AMUWOODOFI04','01','PU 002 - Primary School / Civic Center, Ward 01 (Amuwo-Odofin)','LA-AMU-01-002','Centrally located polling unit 002 in Ward 01 (Amuwo-Odofin)',6.5244,3.3792,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','LA','AMUWOODOFI04','02','PU 001 - Primary School / Civic Center, Ward 02 (Amuwo-Odofin)','LA-AMU-02-001','Centrally located polling unit 001 in Ward 02 (Amuwo-Odofin)',6.5244,3.3792,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','LA','AMUWOODOFI04','02','PU 002 - Primary School / Civic Center, Ward 02 (Amuwo-Odofin)','LA-AMU-02-002','Centrally located polling unit 002 in Ward 02 (Amuwo-Odofin)',6.5244,3.3792,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','LA','APAPA05','01','PU 001 - Primary School / Civic Center, Ward 01 (Apapa)','LA-APA-01-001','Centrally located polling unit 001 in Ward 01 (Apapa)',6.5244,3.3792,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','LA','APAPA05','01','PU 002 - Primary School / Civic Center, Ward 01 (Apapa)','LA-APA-01-002','Centrally located polling unit 002 in Ward 01 (Apapa)',6.5244,3.3792,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','LA','APAPA05','02','PU 001 - Primary School / Civic Center, Ward 02 (Apapa)','LA-APA-02-001','Centrally located polling unit 001 in Ward 02 (Apapa)',6.5244,3.3792,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','LA','APAPA05','02','PU 002 - Primary School / Civic Center, Ward 02 (Apapa)','LA-APA-02-002','Centrally located polling unit 002 in Ward 02 (Apapa)',6.5244,3.3792,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','LA','BADAGRY06','01','PU 001 - Primary School / Civic Center, Ward 01 (Badagry)','LA-BAD-01-001','Centrally located polling unit 001 in Ward 01 (Badagry)',6.5244,3.3792,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','LA','BADAGRY06','01','PU 002 - Primary School / Civic Center, Ward 01 (Badagry)','LA-BAD-01-002','Centrally located polling unit 002 in Ward 01 (Badagry)',6.5244,3.3792,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','LA','BADAGRY06','02','PU 001 - Primary School / Civic Center, Ward 02 (Badagry)','LA-BAD-02-001','Centrally located polling unit 001 in Ward 02 (Badagry)',6.5244,3.3792,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','LA','BADAGRY06','02','PU 002 - Primary School / Civic Center, Ward 02 (Badagry)','LA-BAD-02-002','Centrally located polling unit 002 in Ward 02 (Badagry)',6.5244,3.3792,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','LA','EPE07','01','PU 001 - Primary School / Civic Center, Ward 01 (Epe)','LA-EPE-01-001','Centrally located polling unit 001 in Ward 01 (Epe)',6.5244,3.3792,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','LA','EPE07','01','PU 002 - Primary School / Civic Center, Ward 01 (Epe)','LA-EPE-01-002','Centrally located polling unit 002 in Ward 01 (Epe)',6.5244,3.3792,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','LA','EPE07','02','PU 001 - Primary School / Civic Center, Ward 02 (Epe)','LA-EPE-02-001','Centrally located polling unit 001 in Ward 02 (Epe)',6.5244,3.3792,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','LA','EPE07','02','PU 002 - Primary School / Civic Center, Ward 02 (Epe)','LA-EPE-02-002','Centrally located polling unit 002 in Ward 02 (Epe)',6.5244,3.3792,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','LA','ETIOSA08','01','PU 001 - Primary School / Civic Center, Ward 01 (Eti-Osa)','LA-ETI-01-001','Centrally located polling unit 001 in Ward 01 (Eti-Osa)',6.5244,3.3792,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','LA','ETIOSA08','01','PU 002 - Primary School / Civic Center, Ward 01 (Eti-Osa)','LA-ETI-01-002','Centrally located polling unit 002 in Ward 01 (Eti-Osa)',6.5244,3.3792,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','LA','ETIOSA08','02','PU 001 - Primary School / Civic Center, Ward 02 (Eti-Osa)','LA-ETI-02-001','Centrally located polling unit 001 in Ward 02 (Eti-Osa)',6.5244,3.3792,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','LA','ETIOSA08','02','PU 002 - Primary School / Civic Center, Ward 02 (Eti-Osa)','LA-ETI-02-002','Centrally located polling unit 002 in Ward 02 (Eti-Osa)',6.5244,3.3792,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','LA','IBEJULEKKI09','01','PU 001 - Primary School / Civic Center, Ward 01 (Ibeju-Lekki)','LA-IBE-01-001','Centrally located polling unit 001 in Ward 01 (Ibeju-Lekki)',6.5244,3.3792,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','LA','IBEJULEKKI09','01','PU 002 - Primary School / Civic Center, Ward 01 (Ibeju-Lekki)','LA-IBE-01-002','Centrally located polling unit 002 in Ward 01 (Ibeju-Lekki)',6.5244,3.3792,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','LA','IBEJULEKKI09','02','PU 001 - Primary School / Civic Center, Ward 02 (Ibeju-Lekki)','LA-IBE-02-001','Centrally located polling unit 001 in Ward 02 (Ibeju-Lekki)',6.5244,3.3792,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','LA','IBEJULEKKI09','02','PU 002 - Primary School / Civic Center, Ward 02 (Ibeju-Lekki)','LA-IBE-02-002','Centrally located polling unit 002 in Ward 02 (Ibeju-Lekki)',6.5244,3.3792,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','LA','IFAKOIJAIY10','01','PU 001 - Primary School / Civic Center, Ward 01 (Ifako-Ijaiye)','LA-IFA-01-001','Centrally located polling unit 001 in Ward 01 (Ifako-Ijaiye)',6.5244,3.3792,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','LA','IFAKOIJAIY10','01','PU 002 - Primary School / Civic Center, Ward 01 (Ifako-Ijaiye)','LA-IFA-01-002','Centrally located polling unit 002 in Ward 01 (Ifako-Ijaiye)',6.5244,3.3792,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','LA','IFAKOIJAIY10','02','PU 001 - Primary School / Civic Center, Ward 02 (Ifako-Ijaiye)','LA-IFA-02-001','Centrally located polling unit 001 in Ward 02 (Ifako-Ijaiye)',6.5244,3.3792,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','LA','IFAKOIJAIY10','02','PU 002 - Primary School / Civic Center, Ward 02 (Ifako-Ijaiye)','LA-IFA-02-002','Centrally located polling unit 002 in Ward 02 (Ifako-Ijaiye)',6.5244,3.3792,1,'2026-11-15 15:41:23');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','LA','IKEJA11','01','PU 001 - Primary School / Civic Center, Ward 01 (Ikeja)','LA-IKE-01-001','Centrally located polling unit 001 in Ward 01 (Ikeja)',6.5244,3.3792,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','LA','IKEJA11','01','PU 002 - Primary School / Civic Center, Ward 01 (Ikeja)','LA-IKE-01-002','Centrally located polling unit 002 in Ward 01 (Ikeja)',6.5244,3.3792,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','LA','IKEJA11','02','PU 001 - Primary School / Civic Center, Ward 02 (Ikeja)','LA-IKE-02-001','Centrally located polling unit 001 in Ward 02 (Ikeja)',6.5244,3.3792,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','LA','IKEJA11','02','PU 002 - Primary School / Civic Center, Ward 02 (Ikeja)','LA-IKE-02-002','Centrally located polling unit 002 in Ward 02 (Ikeja)',6.5244,3.3792,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','LA','IKORODU12','01','PU 001 - Primary School / Civic Center, Ward 01 (Ikorodu)','LA-IKO-01-001','Centrally located polling unit 001 in Ward 01 (Ikorodu)',6.5244,3.3792,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','LA','IKORODU12','01','PU 002 - Primary School / Civic Center, Ward 01 (Ikorodu)','LA-IKO-01-002','Centrally located polling unit 002 in Ward 01 (Ikorodu)',6.5244,3.3792,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','LA','IKORODU12','02','PU 001 - Primary School / Civic Center, Ward 02 (Ikorodu)','LA-IKO-02-001','Centrally located polling unit 001 in Ward 02 (Ikorodu)',6.5244,3.3792,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','LA','IKORODU12','02','PU 002 - Primary School / Civic Center, Ward 02 (Ikorodu)','LA-IKO-02-002','Centrally located polling unit 002 in Ward 02 (Ikorodu)',6.5244,3.3792,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','LA','KOSOFE13','01','PU 001 - Primary School / Civic Center, Ward 01 (Kosofe)','LA-KOS-01-001','Centrally located polling unit 001 in Ward 01 (Kosofe)',6.5244,3.3792,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','LA','KOSOFE13','01','PU 002 - Primary School / Civic Center, Ward 01 (Kosofe)','LA-KOS-01-002','Centrally located polling unit 002 in Ward 01 (Kosofe)',6.5244,3.3792,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','LA','KOSOFE13','02','PU 001 - Primary School / Civic Center, Ward 02 (Kosofe)','LA-KOS-02-001','Centrally located polling unit 001 in Ward 02 (Kosofe)',6.5244,3.3792,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','LA','KOSOFE13','02','PU 002 - Primary School / Civic Center, Ward 02 (Kosofe)','LA-KOS-02-002','Centrally located polling unit 002 in Ward 02 (Kosofe)',6.5244,3.3792,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','LA','LAGOSMAINL15','01','PU 001 - Primary School / Civic Center, Ward 01 (Lagos Mainland)','LA-LAG-01-001','Centrally located polling unit 001 in Ward 01 (Lagos Mainland)',6.5244,3.3792,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','LA','LAGOSMAINL15','01','PU 002 - Primary School / Civic Center, Ward 01 (Lagos Mainland)','LA-LAG-01-002','Centrally located polling unit 002 in Ward 01 (Lagos Mainland)',6.5244,3.3792,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','LA','LAGOSMAINL15','02','PU 001 - Primary School / Civic Center, Ward 02 (Lagos Mainland)','LA-LAG-02-001','Centrally located polling unit 001 in Ward 02 (Lagos Mainland)',6.5244,3.3792,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','LA','LAGOSMAINL15','02','PU 002 - Primary School / Civic Center, Ward 02 (Lagos Mainland)','LA-LAG-02-002','Centrally located polling unit 002 in Ward 02 (Lagos Mainland)',6.5244,3.3792,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','LA','MUSHIN16','01','PU 001 - Primary School / Civic Center, Ward 01 (Mushin)','LA-MUS-01-001','Centrally located polling unit 001 in Ward 01 (Mushin)',6.5244,3.3792,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','LA','MUSHIN16','01','PU 002 - Primary School / Civic Center, Ward 01 (Mushin)','LA-MUS-01-002','Centrally located polling unit 002 in Ward 01 (Mushin)',6.5244,3.3792,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','LA','MUSHIN16','02','PU 001 - Primary School / Civic Center, Ward 02 (Mushin)','LA-MUS-02-001','Centrally located polling unit 001 in Ward 02 (Mushin)',6.5244,3.3792,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','LA','MUSHIN16','02','PU 002 - Primary School / Civic Center, Ward 02 (Mushin)','LA-MUS-02-002','Centrally located polling unit 002 in Ward 02 (Mushin)',6.5244,3.3792,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','LA','OJO17','01','PU 001 - Primary School / Civic Center, Ward 01 (Ojo)','LA-OJO-01-001','Centrally located polling unit 001 in Ward 01 (Ojo)',6.5244,3.3792,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','LA','OJO17','01','PU 002 - Primary School / Civic Center, Ward 01 (Ojo)','LA-OJO-01-002','Centrally located polling unit 002 in Ward 01 (Ojo)',6.5244,3.3792,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','LA','OJO17','02','PU 001 - Primary School / Civic Center, Ward 02 (Ojo)','LA-OJO-02-001','Centrally located polling unit 001 in Ward 02 (Ojo)',6.5244,3.3792,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','LA','OJO17','02','PU 002 - Primary School / Civic Center, Ward 02 (Ojo)','LA-OJO-02-002','Centrally located polling unit 002 in Ward 02 (Ojo)',6.5244,3.3792,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','LA','OSHODIISOL18','01','PU 001 - Primary School / Civic Center, Ward 01 (Oshodi-Isolo)','LA-OSH-01-001','Centrally located polling unit 001 in Ward 01 (Oshodi-Isolo)',6.5244,3.3792,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','LA','OSHODIISOL18','01','PU 002 - Primary School / Civic Center, Ward 01 (Oshodi-Isolo)','LA-OSH-01-002','Centrally located polling unit 002 in Ward 01 (Oshodi-Isolo)',6.5244,3.3792,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','LA','OSHODIISOL18','02','PU 001 - Primary School / Civic Center, Ward 02 (Oshodi-Isolo)','LA-OSH-02-001','Centrally located polling unit 001 in Ward 02 (Oshodi-Isolo)',6.5244,3.3792,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','LA','OSHODIISOL18','02','PU 002 - Primary School / Civic Center, Ward 02 (Oshodi-Isolo)','LA-OSH-02-002','Centrally located polling unit 002 in Ward 02 (Oshodi-Isolo)',6.5244,3.3792,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','LA','SHOMOLU19','01','PU 001 - Primary School / Civic Center, Ward 01 (Shomolu)','LA-SHO-01-001','Centrally located polling unit 001 in Ward 01 (Shomolu)',6.5244,3.3792,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','LA','SHOMOLU19','01','PU 002 - Primary School / Civic Center, Ward 01 (Shomolu)','LA-SHO-01-002','Centrally located polling unit 002 in Ward 01 (Shomolu)',6.5244,3.3792,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','LA','SHOMOLU19','02','PU 001 - Primary School / Civic Center, Ward 02 (Shomolu)','LA-SHO-02-001','Centrally located polling unit 001 in Ward 02 (Shomolu)',6.5244,3.3792,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','LA','SHOMOLU19','02','PU 002 - Primary School / Civic Center, Ward 02 (Shomolu)','LA-SHO-02-002','Centrally located polling unit 002 in Ward 02 (Shomolu)',6.5244,3.3792,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','LA','SURULERE20','01','PU 001 - Primary School / Civic Center, Ward 01 (Surulere)','LA-SUR-01-001','Centrally located polling unit 001 in Ward 01 (Surulere)',6.5244,3.3792,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','LA','SURULERE20','01','PU 002 - Primary School / Civic Center, Ward 01 (Surulere)','LA-SUR-01-002','Centrally located polling unit 002 in Ward 01 (Surulere)',6.5244,3.3792,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','LA','SURULERE20','02','PU 001 - Primary School / Civic Center, Ward 02 (Surulere)','LA-SUR-02-001','Centrally located polling unit 001 in Ward 02 (Surulere)',6.5244,3.3792,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','LA','SURULERE20','02','PU 002 - Primary School / Civic Center, Ward 02 (Surulere)','LA-SUR-02-002','Centrally located polling unit 002 in Ward 02 (Surulere)',6.5244,3.3792,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','RI','ABUAODUAL01','01','PU 001 - Primary School / Civic Center, Ward 01 (Abua/Odual)','RI-ABU-01-001','Centrally located polling unit 001 in Ward 01 (Abua/Odual)',11.9964,8.5167,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','RI','ABUAODUAL01','01','PU 002 - Primary School / Civic Center, Ward 01 (Abua/Odual)','RI-ABU-01-002','Centrally located polling unit 002 in Ward 01 (Abua/Odual)',11.9964,8.5167,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','RI','AHOADAWEST03','01','PU 001 - Primary School / Civic Center, Ward 01 (Ahoada West)','RI-AHO-01-001','Centrally located polling unit 001 in Ward 01 (Ahoada West)',11.9964,8.5167,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','RI','AHOADAWEST03','01','PU 002 - Primary School / Civic Center, Ward 01 (Ahoada West)','RI-AHO-01-002','Centrally located polling unit 002 in Ward 01 (Ahoada West)',11.9964,8.5167,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','RI','AKUKUTORU04','01','PU 001 - Primary School / Civic Center, Ward 01 (Akuku-Toru)','RI-AKU-01-001','Centrally located polling unit 001 in Ward 01 (Akuku-Toru)',11.9964,8.5167,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','RI','AKUKUTORU04','01','PU 002 - Primary School / Civic Center, Ward 01 (Akuku-Toru)','RI-AKU-01-002','Centrally located polling unit 002 in Ward 01 (Akuku-Toru)',11.9964,8.5167,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','RI','ANDONI05','01','PU 001 - Primary School / Civic Center, Ward 01 (Andoni)','RI-AND-01-001','Centrally located polling unit 001 in Ward 01 (Andoni)',11.9964,8.5167,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','RI','ANDONI05','01','PU 002 - Primary School / Civic Center, Ward 01 (Andoni)','RI-AND-01-002','Centrally located polling unit 002 in Ward 01 (Andoni)',11.9964,8.5167,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','RI','ASARITORU06','01','PU 001 - Primary School / Civic Center, Ward 01 (Asari-Toru)','RI-ASA-01-001','Centrally located polling unit 001 in Ward 01 (Asari-Toru)',11.9964,8.5167,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','RI','ASARITORU06','01','PU 002 - Primary School / Civic Center, Ward 01 (Asari-Toru)','RI-ASA-01-002','Centrally located polling unit 002 in Ward 01 (Asari-Toru)',11.9964,8.5167,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','RI','BONNY07','01','PU 001 - Primary School / Civic Center, Ward 01 (Bonny)','RI-BON-01-001','Centrally located polling unit 001 in Ward 01 (Bonny)',11.9964,8.5167,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','RI','BONNY07','01','PU 002 - Primary School / Civic Center, Ward 01 (Bonny)','RI-BON-01-002','Centrally located polling unit 002 in Ward 01 (Bonny)',11.9964,8.5167,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','RI','DEGEMA08','01','PU 001 - Primary School / Civic Center, Ward 01 (Degema)','RI-DEG-01-001','Centrally located polling unit 001 in Ward 01 (Degema)',11.9964,8.5167,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','RI','DEGEMA08','01','PU 002 - Primary School / Civic Center, Ward 01 (Degema)','RI-DEG-01-002','Centrally located polling unit 002 in Ward 01 (Degema)',11.9964,8.5167,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','RI','ELEME09','01','PU 001 - Primary School / Civic Center, Ward 01 (Eleme)','RI-ELE-01-001','Centrally located polling unit 001 in Ward 01 (Eleme)',11.9964,8.5167,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','RI','ELEME09','01','PU 002 - Primary School / Civic Center, Ward 01 (Eleme)','RI-ELE-01-002','Centrally located polling unit 002 in Ward 01 (Eleme)',11.9964,8.5167,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','RI','EMUOHA10','01','PU 001 - Primary School / Civic Center, Ward 01 (Emuoha)','RI-EMU-01-001','Centrally located polling unit 001 in Ward 01 (Emuoha)',11.9964,8.5167,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','RI','EMUOHA10','01','PU 002 - Primary School / Civic Center, Ward 01 (Emuoha)','RI-EMU-01-002','Centrally located polling unit 002 in Ward 01 (Emuoha)',11.9964,8.5167,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','RI','ETCHE11','01','PU 001 - Primary School / Civic Center, Ward 01 (Etche)','RI-ETC-01-001','Centrally located polling unit 001 in Ward 01 (Etche)',11.9964,8.5167,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','RI','ETCHE11','01','PU 002 - Primary School / Civic Center, Ward 01 (Etche)','RI-ETC-01-002','Centrally located polling unit 002 in Ward 01 (Etche)',11.9964,8.5167,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','RI','GOKANA12','01','PU 001 - Primary School / Civic Center, Ward 01 (Gokana)','RI-GOK-01-001','Centrally located polling unit 001 in Ward 01 (Gokana)',11.9964,8.5167,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','RI','GOKANA12','01','PU 002 - Primary School / Civic Center, Ward 01 (Gokana)','RI-GOK-01-002','Centrally located polling unit 002 in Ward 01 (Gokana)',11.9964,8.5167,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','RI','IKWERRE13','01','PU 001 - Primary School / Civic Center, Ward 01 (Ikwerre)','RI-IKW-01-001','Centrally located polling unit 001 in Ward 01 (Ikwerre)',11.9964,8.5167,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','RI','IKWERRE13','01','PU 002 - Primary School / Civic Center, Ward 01 (Ikwerre)','RI-IKW-01-002','Centrally located polling unit 002 in Ward 01 (Ikwerre)',11.9964,8.5167,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','RI','KHANA14','01','PU 001 - Primary School / Civic Center, Ward 01 (Khana)','RI-KHA-01-001','Centrally located polling unit 001 in Ward 01 (Khana)',11.9964,8.5167,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','RI','KHANA14','01','PU 002 - Primary School / Civic Center, Ward 01 (Khana)','RI-KHA-01-002','Centrally located polling unit 002 in Ward 01 (Khana)',11.9964,8.5167,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','RI','OBIOAKPOR15','01','PU 001 - Primary School / Civic Center, Ward 01 (Obio/Akpor)','RI-OBI-01-001','Centrally located polling unit 001 in Ward 01 (Obio/Akpor)',11.9964,8.5167,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','RI','OBIOAKPOR15','01','PU 002 - Primary School / Civic Center, Ward 01 (Obio/Akpor)','RI-OBI-01-002','Centrally located polling unit 002 in Ward 01 (Obio/Akpor)',11.9964,8.5167,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','RI','OGBAEGBEMA16','01','PU 001 - Primary School / Civic Center, Ward 01 (Ogba/Egbema/Ndoni)','RI-OGB-01-001','Centrally located polling unit 001 in Ward 01 (Ogba/Egbema/Ndoni)',11.9964,8.5167,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','RI','OGBAEGBEMA16','01','PU 002 - Primary School / Civic Center, Ward 01 (Ogba/Egbema/Ndoni)','RI-OGB-01-002','Centrally located polling unit 002 in Ward 01 (Ogba/Egbema/Ndoni)',11.9964,8.5167,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','RI','OGUBOLO17','01','PU 001 - Primary School / Civic Center, Ward 01 (Ogu/Bolo)','RI-OGU-01-001','Centrally located polling unit 001 in Ward 01 (Ogu/Bolo)',11.9964,8.5167,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','RI','OGUBOLO17','01','PU 002 - Primary School / Civic Center, Ward 01 (Ogu/Bolo)','RI-OGU-01-002','Centrally located polling unit 002 in Ward 01 (Ogu/Bolo)',11.9964,8.5167,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','RI','OKRIKA18','01','PU 001 - Primary School / Civic Center, Ward 01 (Okrika)','RI-OKR-01-001','Centrally located polling unit 001 in Ward 01 (Okrika)',11.9964,8.5167,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','RI','OKRIKA18','01','PU 002 - Primary School / Civic Center, Ward 01 (Okrika)','RI-OKR-01-002','Centrally located polling unit 002 in Ward 01 (Okrika)',11.9964,8.5167,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','RI','OMUMA19','01','PU 001 - Primary School / Civic Center, Ward 01 (Omuma)','RI-OMU-01-001','Centrally located polling unit 001 in Ward 01 (Omuma)',11.9964,8.5167,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','RI','OMUMA19','01','PU 002 - Primary School / Civic Center, Ward 01 (Omuma)','RI-OMU-01-002','Centrally located polling unit 002 in Ward 01 (Omuma)',11.9964,8.5167,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','RI','OPOBONKORO20','01','PU 001 - Primary School / Civic Center, Ward 01 (Opobo/Nkoro)','RI-OPO-01-001','Centrally located polling unit 001 in Ward 01 (Opobo/Nkoro)',11.9964,8.5167,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','RI','OPOBONKORO20','01','PU 002 - Primary School / Civic Center, Ward 01 (Opobo/Nkoro)','RI-OPO-01-002','Centrally located polling unit 002 in Ward 01 (Opobo/Nkoro)',11.9964,8.5167,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','RI','OYIGBO21','01','PU 001 - Primary School / Civic Center, Ward 01 (Oyigbo)','RI-OYI-01-001','Centrally located polling unit 001 in Ward 01 (Oyigbo)',11.9964,8.5167,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','RI','OYIGBO21','01','PU 002 - Primary School / Civic Center, Ward 01 (Oyigbo)','RI-OYI-01-002','Centrally located polling unit 002 in Ward 01 (Oyigbo)',11.9964,8.5167,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','RI','PORTHARCOU22','01','PU 001 - Primary School / Civic Center, Ward 01 (Port Harcourt)','RI-POR-01-001','Centrally located polling unit 001 in Ward 01 (Port Harcourt)',11.9964,8.5167,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','RI','PORTHARCOU22','01','PU 002 - Primary School / Civic Center, Ward 01 (Port Harcourt)','RI-POR-01-002','Centrally located polling unit 002 in Ward 01 (Port Harcourt)',11.9964,8.5167,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('001','RI','TAI23','01','PU 001 - Primary School / Civic Center, Ward 01 (Tai)','RI-TAI-01-001','Centrally located polling unit 001 in Ward 01 (Tai)',11.9964,8.5167,1,'2026-11-15 15:41:27');
INSERT INTO "polling_units" ("code","state_code","lga_code","ward_code","name","delimitation_code","location_description","latitude","longitude","is_active","created_at") VALUES('002','RI','TAI23','01','PU 002 - Primary School / Civic Center, Ward 01 (Tai)','RI-TAI-01-002','Centrally located polling unit 002 in Ward 01 (Tai)',11.9964,8.5167,1,'2026-11-15 15:41:27');
CREATE TABLE `states` (
	`code` text(2) PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`is_active` integer DEFAULT 1 NOT NULL,
	`created_at` text DEFAULT (datetime('now')) NOT NULL
);
INSERT INTO "states" ("code","name","is_active","created_at") VALUES('AB','Abia',1,'2026-11-15 15:40:25');
INSERT INTO "states" ("code","name","is_active","created_at") VALUES('AD','Adamawa',1,'2026-11-15 15:40:25');
INSERT INTO "states" ("code","name","is_active","created_at") VALUES('AK','Akwa Ibom',1,'2026-11-15 15:40:25');
INSERT INTO "states" ("code","name","is_active","created_at") VALUES('AN','Anambra',1,'2026-11-15 15:40:25');
INSERT INTO "states" ("code","name","is_active","created_at") VALUES('BA','Bauchi',1,'2026-11-15 15:40:25');
INSERT INTO "states" ("code","name","is_active","created_at") VALUES('BY','Bayelsa',1,'2026-11-15 15:40:25');
INSERT INTO "states" ("code","name","is_active","created_at") VALUES('BE','Benue',1,'2026-11-15 15:40:25');
INSERT INTO "states" ("code","name","is_active","created_at") VALUES('BO','Borno',1,'2026-11-15 15:40:25');
INSERT INTO "states" ("code","name","is_active","created_at") VALUES('CR','Cross River',1,'2026-11-15 15:40:25');
INSERT INTO "states" ("code","name","is_active","created_at") VALUES('DE','Delta',1,'2026-11-15 15:40:25');
INSERT INTO "states" ("code","name","is_active","created_at") VALUES('EB','Ebonyi',1,'2026-11-15 15:40:25');
INSERT INTO "states" ("code","name","is_active","created_at") VALUES('ED','Edo',1,'2026-11-15 15:40:25');
INSERT INTO "states" ("code","name","is_active","created_at") VALUES('EK','Ekiti',1,'2026-11-15 15:40:25');
INSERT INTO "states" ("code","name","is_active","created_at") VALUES('EN','Enugu',1,'2026-11-15 15:40:25');
INSERT INTO "states" ("code","name","is_active","created_at") VALUES('FC','Federal Capital Territory',1,'2026-11-15 15:40:25');
INSERT INTO "states" ("code","name","is_active","created_at") VALUES('GO','Gombe',1,'2026-11-15 15:40:25');
INSERT INTO "states" ("code","name","is_active","created_at") VALUES('IM','Imo',1,'2026-11-15 15:40:25');
INSERT INTO "states" ("code","name","is_active","created_at") VALUES('JI','Jigawa',1,'2026-11-15 15:40:25');
INSERT INTO "states" ("code","name","is_active","created_at") VALUES('KD','Kaduna',1,'2026-11-15 15:40:25');
INSERT INTO "states" ("code","name","is_active","created_at") VALUES('KN','Kano',1,'2026-11-15 15:40:25');
INSERT INTO "states" ("code","name","is_active","created_at") VALUES('KT','Katsina',1,'2026-11-15 15:40:25');
INSERT INTO "states" ("code","name","is_active","created_at") VALUES('KE','Kebbi',1,'2026-11-15 15:40:25');
INSERT INTO "states" ("code","name","is_active","created_at") VALUES('KO','Kogi',1,'2026-11-15 15:40:25');
INSERT INTO "states" ("code","name","is_active","created_at") VALUES('KW','Kwara',1,'2026-11-15 15:40:25');
INSERT INTO "states" ("code","name","is_active","created_at") VALUES('LA','Lagos',1,'2026-11-15 15:40:25');
INSERT INTO "states" ("code","name","is_active","created_at") VALUES('NA','Nasarawa',1,'2026-11-15 15:40:25');
INSERT INTO "states" ("code","name","is_active","created_at") VALUES('NI','Niger',1,'2026-11-15 15:40:25');
INSERT INTO "states" ("code","name","is_active","created_at") VALUES('OG','Ogun',1,'2026-11-15 15:40:25');
INSERT INTO "states" ("code","name","is_active","created_at") VALUES('ON','Ondo',1,'2026-11-15 15:40:25');
INSERT INTO "states" ("code","name","is_active","created_at") VALUES('OS','Osun',1,'2026-11-15 15:40:25');
INSERT INTO "states" ("code","name","is_active","created_at") VALUES('OY','Oyo',1,'2026-11-15 15:40:25');
INSERT INTO "states" ("code","name","is_active","created_at") VALUES('PL','Plateau',1,'2026-11-15 15:40:25');
INSERT INTO "states" ("code","name","is_active","created_at") VALUES('RI','Rivers',1,'2026-11-15 15:40:25');
INSERT INTO "states" ("code","name","is_active","created_at") VALUES('SO','Sokoto',1,'2026-11-15 15:40:25');
INSERT INTO "states" ("code","name","is_active","created_at") VALUES('TA','Taraba',1,'2026-11-15 15:40:25');
INSERT INTO "states" ("code","name","is_active","created_at") VALUES('YO','Yobe',1,'2026-11-15 15:40:25');
INSERT INTO "states" ("code","name","is_active","created_at") VALUES('ZA','Zamfara',1,'2026-11-15 15:40:25');
CREATE TABLE `wards` (
	`code` text NOT NULL,
	`state_code` text NOT NULL,
	`lga_code` text NOT NULL,
	`name` text NOT NULL,
	`is_active` integer DEFAULT 1 NOT NULL,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	PRIMARY KEY(`state_code`, `lga_code`, `code`)
);
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','FC','ABAJI01','Ward 01 (Abaji)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('02','FC','ABAJI01','Ward 02 (Abaji)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('03','FC','ABAJI01','Ward 03 (Abaji)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','FC','ABUJAMUNIC02','Ward 01 (Abuja Municipal)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('02','FC','ABUJAMUNIC02','Ward 02 (Abuja Municipal)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('03','FC','ABUJAMUNIC02','Ward 03 (Abuja Municipal)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','FC','BWARI03','Ward 01 (Bwari)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('02','FC','BWARI03','Ward 02 (Bwari)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('03','FC','BWARI03','Ward 03 (Bwari)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','FC','GWAGWALADA04','Ward 01 (Gwagwalada)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('02','FC','GWAGWALADA04','Ward 02 (Gwagwalada)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('03','FC','GWAGWALADA04','Ward 03 (Gwagwalada)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','FC','KUJE05','Ward 01 (Kuje)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('02','FC','KUJE05','Ward 02 (Kuje)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('03','FC','KUJE05','Ward 03 (Kuje)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','FC','KWALI06','Ward 01 (Kwali)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('02','FC','KWALI06','Ward 02 (Kwali)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('03','FC','KWALI06','Ward 03 (Kwali)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','KN','AJINGI01','Ward 01 (Ajingi)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','KN','ALBASU02','Ward 01 (Albasu)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','KN','BAGWAI03','Ward 01 (Bagwai)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','KN','BEBEJI04','Ward 01 (Bebeji)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','KN','BICHI05','Ward 01 (Bichi)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','KN','BUNKURE06','Ward 01 (Bunkure)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','KN','DALA07','Ward 01 (Dala)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','KN','DAMBATTA08','Ward 01 (Dambatta)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','KN','DAWAKINKUD09','Ward 01 (Dawakin Kudu)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','KN','DAWAKINTOF10','Ward 01 (Dawakin Tofa)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','KN','DOGUWA11','Ward 01 (Doguwa)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','KN','FAGGE12','Ward 01 (Fagge)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','KN','GABASAWA13','Ward 01 (Gabasawa)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','KN','GARKO14','Ward 01 (Garko)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','KN','GARUNMALLA15','Ward 01 (Garun Mallam)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','KN','GAYA16','Ward 01 (Gaya)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','KN','GEZAWA17','Ward 01 (Gezawa)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','KN','GWALE18','Ward 01 (Gwale)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','KN','GWARZO19','Ward 01 (Gwarzo)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','KN','KABO20','Ward 01 (Kabo)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','KN','KANOMUNICI21','Ward 01 (Kano Municipal)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','KN','KARAYE22','Ward 01 (Karaye)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','KN','KIBIYA23','Ward 01 (Kibiya)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','KN','KIRU24','Ward 01 (Kiru)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','KN','KUMBOTSO25','Ward 01 (Kumbotso)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','KN','KUNCHI26','Ward 01 (Kunchi)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','KN','KURA27','Ward 01 (Kura)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','KN','MADOBI28','Ward 01 (Madobi)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','KN','MAKODA29','Ward 01 (Makoda)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','KN','MINJIBIR30','Ward 01 (Minjibir)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','KN','NASARAWA31','Ward 01 (Nasarawa)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','KN','RANO32','Ward 01 (Rano)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','KN','RIMINGADO33','Ward 01 (Rimin Gado)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','KN','ROGO34','Ward 01 (Rogo)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','KN','SHANONO35','Ward 01 (Shanono)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','KN','SUMAILA36','Ward 01 (Sumaila)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','KN','TAKAI37','Ward 01 (Takai)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','KN','TARAUNI38','Ward 01 (Tarauni)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','KN','TOFA39','Ward 01 (Tofa)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','KN','TSANYAWA40','Ward 01 (Tsanyawa)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','KN','TUDUNWADA41','Ward 01 (Tudun Wada)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','KN','UNGOGO42','Ward 01 (Ungogo)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','KN','WARAWA43','Ward 01 (Warawa)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','KN','WUDIL44','Ward 01 (Wudil)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','LA','AGEGE01','Ward 01 (Agege)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('02','LA','AGEGE01','Ward 02 (Agege)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','LA','AJEROMIIFE02','Ward 01 (Ajeromi-Ifelodun)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('02','LA','AJEROMIIFE02','Ward 02 (Ajeromi-Ifelodun)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','LA','ALIMOSHO03','Ward 01 (Alimosho)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('02','LA','ALIMOSHO03','Ward 02 (Alimosho)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','LA','AMUWOODOFI04','Ward 01 (Amuwo-Odofin)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('02','LA','AMUWOODOFI04','Ward 02 (Amuwo-Odofin)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','LA','APAPA05','Ward 01 (Apapa)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('02','LA','APAPA05','Ward 02 (Apapa)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','LA','BADAGRY06','Ward 01 (Badagry)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('02','LA','BADAGRY06','Ward 02 (Badagry)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','LA','EPE07','Ward 01 (Epe)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('02','LA','EPE07','Ward 02 (Epe)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','LA','ETIOSA08','Ward 01 (Eti-Osa)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('02','LA','ETIOSA08','Ward 02 (Eti-Osa)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','LA','IBEJULEKKI09','Ward 01 (Ibeju-Lekki)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('02','LA','IBEJULEKKI09','Ward 02 (Ibeju-Lekki)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','LA','IFAKOIJAIY10','Ward 01 (Ifako-Ijaiye)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('02','LA','IFAKOIJAIY10','Ward 02 (Ifako-Ijaiye)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','LA','IKEJA11','Ward 01 (Ikeja)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('02','LA','IKEJA11','Ward 02 (Ikeja)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','LA','IKORODU12','Ward 01 (Ikorodu)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('02','LA','IKORODU12','Ward 02 (Ikorodu)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','LA','KOSOFE13','Ward 01 (Kosofe)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('02','LA','KOSOFE13','Ward 02 (Kosofe)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','LA','LAGOSISLAN14','Ward 01 (Lagos Island)',1,'2026-11-15 15:41:13');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('02','LA','LAGOSISLAN14','Ward 02 (Lagos Island)',1,'2026-11-15 15:41:18');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','LA','LAGOSMAINL15','Ward 01 (Lagos Mainland)',1,'2026-11-15 15:41:18');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('02','LA','LAGOSMAINL15','Ward 02 (Lagos Mainland)',1,'2026-11-15 15:41:18');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','LA','MUSHIN16','Ward 01 (Mushin)',1,'2026-11-15 15:41:18');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('02','LA','MUSHIN16','Ward 02 (Mushin)',1,'2026-11-15 15:41:18');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','LA','OJO17','Ward 01 (Ojo)',1,'2026-11-15 15:41:18');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('02','LA','OJO17','Ward 02 (Ojo)',1,'2026-11-15 15:41:18');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','LA','OSHODIISOL18','Ward 01 (Oshodi-Isolo)',1,'2026-11-15 15:41:18');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('02','LA','OSHODIISOL18','Ward 02 (Oshodi-Isolo)',1,'2026-11-15 15:41:18');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','LA','SHOMOLU19','Ward 01 (Shomolu)',1,'2026-11-15 15:41:18');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('02','LA','SHOMOLU19','Ward 02 (Shomolu)',1,'2026-11-15 15:41:18');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','LA','SURULERE20','Ward 01 (Surulere)',1,'2026-11-15 15:41:18');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('02','LA','SURULERE20','Ward 02 (Surulere)',1,'2026-11-15 15:41:18');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','RI','ABUAODUAL01','Ward 01 (Abua/Odual)',1,'2026-11-15 15:41:18');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','RI','AHOADAEAST02','Ward 01 (Ahoada East)',1,'2026-11-15 15:41:18');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','RI','AHOADAWEST03','Ward 01 (Ahoada West)',1,'2026-11-15 15:41:18');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','RI','AKUKUTORU04','Ward 01 (Akuku-Toru)',1,'2026-11-15 15:41:18');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','RI','ANDONI05','Ward 01 (Andoni)',1,'2026-11-15 15:41:18');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','RI','ASARITORU06','Ward 01 (Asari-Toru)',1,'2026-11-15 15:41:18');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','RI','BONNY07','Ward 01 (Bonny)',1,'2026-11-15 15:41:18');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','RI','DEGEMA08','Ward 01 (Degema)',1,'2026-11-15 15:41:18');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','RI','ELEME09','Ward 01 (Eleme)',1,'2026-11-15 15:41:18');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','RI','EMUOHA10','Ward 01 (Emuoha)',1,'2026-11-15 15:41:18');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','RI','ETCHE11','Ward 01 (Etche)',1,'2026-11-15 15:41:18');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','RI','GOKANA12','Ward 01 (Gokana)',1,'2026-11-15 15:41:18');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','RI','IKWERRE13','Ward 01 (Ikwerre)',1,'2026-11-15 15:41:18');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','RI','KHANA14','Ward 01 (Khana)',1,'2026-11-15 15:41:18');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','RI','OBIOAKPOR15','Ward 01 (Obio/Akpor)',1,'2026-11-15 15:41:18');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','RI','OGBAEGBEMA16','Ward 01 (Ogba/Egbema/Ndoni)',1,'2026-11-15 15:41:18');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','RI','OGUBOLO17','Ward 01 (Ogu/Bolo)',1,'2026-11-15 15:41:18');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','RI','OKRIKA18','Ward 01 (Okrika)',1,'2026-11-15 15:41:18');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','RI','OMUMA19','Ward 01 (Omuma)',1,'2026-11-15 15:41:18');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','RI','OPOBONKORO20','Ward 01 (Opobo/Nkoro)',1,'2026-11-15 15:41:18');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','RI','OYIGBO21','Ward 01 (Oyigbo)',1,'2026-11-15 15:41:18');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','RI','PORTHARCOU22','Ward 01 (Port Harcourt)',1,'2026-11-15 15:41:18');
INSERT INTO "wards" ("code","state_code","lga_code","name","is_active","created_at") VALUES('01','RI','TAI23','Ward 01 (Tai)',1,'2026-11-15 15:41:18');
CREATE TABLE `candidates` (
	`id` text PRIMARY KEY NOT NULL,
	`contest_id` text NOT NULL,
	`party_id` text NOT NULL,
	`first_name` text NOT NULL,
	`last_name` text NOT NULL,
	`running_mate_name` text,
	`ballot_order` integer DEFAULT 0 NOT NULL,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	FOREIGN KEY (`contest_id`) REFERENCES `contests`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`party_id`) REFERENCES `parties`(`id`) ON UPDATE no action ON DELETE cascade
);
CREATE TABLE `constituencies` (
	`id` text PRIMARY KEY NOT NULL,
	`code` text NOT NULL,
	`name` text NOT NULL,
	`type` text NOT NULL,
	`state_code` text NOT NULL,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	FOREIGN KEY (`state_code`) REFERENCES `states`(`code`) ON UPDATE no action ON DELETE no action
);
CREATE TABLE `contest_parties` (
	`contest_id` text NOT NULL,
	`party_id` text NOT NULL,
	`candidate_id` text,
	`is_active` integer DEFAULT 1 NOT NULL,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	PRIMARY KEY(`contest_id`, `party_id`),
	FOREIGN KEY (`contest_id`) REFERENCES `contests`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`party_id`) REFERENCES `parties`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`candidate_id`) REFERENCES `candidates`(`id`) ON UPDATE no action ON DELETE no action
);
INSERT INTO "contest_parties" ("contest_id","party_id","candidate_id","is_active","created_at") VALUES('CONT-PRES-2027','party-a',NULL,1,'2026-11-15 15:41:32');
INSERT INTO "contest_parties" ("contest_id","party_id","candidate_id","is_active","created_at") VALUES('CONT-PRES-2027','party-aa',NULL,1,'2026-11-15 15:41:32');
INSERT INTO "contest_parties" ("contest_id","party_id","candidate_id","is_active","created_at") VALUES('CONT-PRES-2027','party-aac',NULL,1,'2026-11-15 15:41:32');
INSERT INTO "contest_parties" ("contest_id","party_id","candidate_id","is_active","created_at") VALUES('CONT-PRES-2027','party-adc',NULL,1,'2026-11-15 15:41:32');
INSERT INTO "contest_parties" ("contest_id","party_id","candidate_id","is_active","created_at") VALUES('CONT-PRES-2027','party-adp',NULL,1,'2026-11-15 15:41:32');
INSERT INTO "contest_parties" ("contest_id","party_id","candidate_id","is_active","created_at") VALUES('CONT-PRES-2027','party-apc',NULL,1,'2026-11-15 15:41:32');
INSERT INTO "contest_parties" ("contest_id","party_id","candidate_id","is_active","created_at") VALUES('CONT-PRES-2027','party-apga',NULL,1,'2026-11-15 15:41:32');
INSERT INTO "contest_parties" ("contest_id","party_id","candidate_id","is_active","created_at") VALUES('CONT-PRES-2027','party-apm',NULL,1,'2026-11-15 15:41:32');
INSERT INTO "contest_parties" ("contest_id","party_id","candidate_id","is_active","created_at") VALUES('CONT-PRES-2027','party-app',NULL,1,'2026-11-15 15:41:32');
INSERT INTO "contest_parties" ("contest_id","party_id","candidate_id","is_active","created_at") VALUES('CONT-PRES-2027','party-bp',NULL,1,'2026-11-15 15:41:32');
INSERT INTO "contest_parties" ("contest_id","party_id","candidate_id","is_active","created_at") VALUES('CONT-PRES-2027','party-lp',NULL,1,'2026-11-15 15:41:32');
INSERT INTO "contest_parties" ("contest_id","party_id","candidate_id","is_active","created_at") VALUES('CONT-PRES-2027','party-nnpp',NULL,1,'2026-11-15 15:41:32');
INSERT INTO "contest_parties" ("contest_id","party_id","candidate_id","is_active","created_at") VALUES('CONT-PRES-2027','party-nrm',NULL,1,'2026-11-15 15:41:32');
INSERT INTO "contest_parties" ("contest_id","party_id","candidate_id","is_active","created_at") VALUES('CONT-PRES-2027','party-pdp',NULL,1,'2026-11-15 15:41:32');
INSERT INTO "contest_parties" ("contest_id","party_id","candidate_id","is_active","created_at") VALUES('CONT-PRES-2027','party-prp',NULL,1,'2026-11-15 15:41:32');
INSERT INTO "contest_parties" ("contest_id","party_id","candidate_id","is_active","created_at") VALUES('CONT-PRES-2027','party-sdp',NULL,1,'2026-11-15 15:41:32');
INSERT INTO "contest_parties" ("contest_id","party_id","candidate_id","is_active","created_at") VALUES('CONT-PRES-2027','party-ypp',NULL,1,'2026-11-15 15:41:32');
INSERT INTO "contest_parties" ("contest_id","party_id","candidate_id","is_active","created_at") VALUES('CONT-PRES-2027','party-zlp',NULL,1,'2026-11-15 15:41:32');
INSERT INTO "contest_parties" ("contest_id","party_id","candidate_id","is_active","created_at") VALUES('CONT-GOV-LA-2027','party-a',NULL,1,'2026-11-15 15:41:32');
INSERT INTO "contest_parties" ("contest_id","party_id","candidate_id","is_active","created_at") VALUES('CONT-GOV-LA-2027','party-aa',NULL,1,'2026-11-15 15:41:32');
INSERT INTO "contest_parties" ("contest_id","party_id","candidate_id","is_active","created_at") VALUES('CONT-GOV-LA-2027','party-aac',NULL,1,'2026-11-15 15:41:32');
INSERT INTO "contest_parties" ("contest_id","party_id","candidate_id","is_active","created_at") VALUES('CONT-GOV-LA-2027','party-adc',NULL,1,'2026-11-15 15:41:32');
INSERT INTO "contest_parties" ("contest_id","party_id","candidate_id","is_active","created_at") VALUES('CONT-GOV-LA-2027','party-adp',NULL,1,'2026-11-15 15:41:32');
INSERT INTO "contest_parties" ("contest_id","party_id","candidate_id","is_active","created_at") VALUES('CONT-GOV-LA-2027','party-apc',NULL,1,'2026-11-15 15:41:32');
INSERT INTO "contest_parties" ("contest_id","party_id","candidate_id","is_active","created_at") VALUES('CONT-GOV-LA-2027','party-apga',NULL,1,'2026-11-15 15:41:32');
INSERT INTO "contest_parties" ("contest_id","party_id","candidate_id","is_active","created_at") VALUES('CONT-GOV-LA-2027','party-apm',NULL,1,'2026-11-15 15:41:32');
INSERT INTO "contest_parties" ("contest_id","party_id","candidate_id","is_active","created_at") VALUES('CONT-GOV-LA-2027','party-app',NULL,1,'2026-11-15 15:41:32');
INSERT INTO "contest_parties" ("contest_id","party_id","candidate_id","is_active","created_at") VALUES('CONT-GOV-LA-2027','party-bp',NULL,1,'2026-11-15 15:41:32');
INSERT INTO "contest_parties" ("contest_id","party_id","candidate_id","is_active","created_at") VALUES('CONT-GOV-LA-2027','party-lp',NULL,1,'2026-11-15 15:41:32');
INSERT INTO "contest_parties" ("contest_id","party_id","candidate_id","is_active","created_at") VALUES('CONT-GOV-LA-2027','party-nnpp',NULL,1,'2026-11-15 15:41:32');
INSERT INTO "contest_parties" ("contest_id","party_id","candidate_id","is_active","created_at") VALUES('CONT-GOV-LA-2027','party-nrm',NULL,1,'2026-11-15 15:41:32');
INSERT INTO "contest_parties" ("contest_id","party_id","candidate_id","is_active","created_at") VALUES('CONT-GOV-LA-2027','party-pdp',NULL,1,'2026-11-15 15:41:32');
INSERT INTO "contest_parties" ("contest_id","party_id","candidate_id","is_active","created_at") VALUES('CONT-GOV-LA-2027','party-prp',NULL,1,'2026-11-15 15:41:32');
INSERT INTO "contest_parties" ("contest_id","party_id","candidate_id","is_active","created_at") VALUES('CONT-GOV-LA-2027','party-sdp',NULL,1,'2026-11-15 15:41:32');
INSERT INTO "contest_parties" ("contest_id","party_id","candidate_id","is_active","created_at") VALUES('CONT-GOV-LA-2027','party-ypp',NULL,1,'2026-11-15 15:41:32');
INSERT INTO "contest_parties" ("contest_id","party_id","candidate_id","is_active","created_at") VALUES('CONT-GOV-LA-2027','party-zlp',NULL,1,'2026-11-15 15:41:32');
INSERT INTO "contest_parties" ("contest_id","party_id","candidate_id","is_active","created_at") VALUES('CONT-SEN-FC-2027','party-a',NULL,1,'2026-11-15 15:41:32');
INSERT INTO "contest_parties" ("contest_id","party_id","candidate_id","is_active","created_at") VALUES('CONT-SEN-FC-2027','party-aa',NULL,1,'2026-11-15 15:41:32');
INSERT INTO "contest_parties" ("contest_id","party_id","candidate_id","is_active","created_at") VALUES('CONT-SEN-FC-2027','party-aac',NULL,1,'2026-11-15 15:41:32');
INSERT INTO "contest_parties" ("contest_id","party_id","candidate_id","is_active","created_at") VALUES('CONT-SEN-FC-2027','party-adc',NULL,1,'2026-11-15 15:41:32');
INSERT INTO "contest_parties" ("contest_id","party_id","candidate_id","is_active","created_at") VALUES('CONT-SEN-FC-2027','party-adp',NULL,1,'2026-11-15 15:41:32');
INSERT INTO "contest_parties" ("contest_id","party_id","candidate_id","is_active","created_at") VALUES('CONT-SEN-FC-2027','party-apc',NULL,1,'2026-11-15 15:41:32');
INSERT INTO "contest_parties" ("contest_id","party_id","candidate_id","is_active","created_at") VALUES('CONT-SEN-FC-2027','party-apga',NULL,1,'2026-11-15 15:41:32');
INSERT INTO "contest_parties" ("contest_id","party_id","candidate_id","is_active","created_at") VALUES('CONT-SEN-FC-2027','party-apm',NULL,1,'2026-11-15 15:41:32');
INSERT INTO "contest_parties" ("contest_id","party_id","candidate_id","is_active","created_at") VALUES('CONT-SEN-FC-2027','party-app',NULL,1,'2026-11-15 15:41:32');
INSERT INTO "contest_parties" ("contest_id","party_id","candidate_id","is_active","created_at") VALUES('CONT-SEN-FC-2027','party-bp',NULL,1,'2026-11-15 15:41:32');
INSERT INTO "contest_parties" ("contest_id","party_id","candidate_id","is_active","created_at") VALUES('CONT-SEN-FC-2027','party-lp',NULL,1,'2026-11-15 15:41:32');
INSERT INTO "contest_parties" ("contest_id","party_id","candidate_id","is_active","created_at") VALUES('CONT-SEN-FC-2027','party-nnpp',NULL,1,'2026-11-15 15:41:32');
INSERT INTO "contest_parties" ("contest_id","party_id","candidate_id","is_active","created_at") VALUES('CONT-SEN-FC-2027','party-nrm',NULL,1,'2026-11-15 15:41:32');
INSERT INTO "contest_parties" ("contest_id","party_id","candidate_id","is_active","created_at") VALUES('CONT-SEN-FC-2027','party-pdp',NULL,1,'2026-11-15 15:41:32');
INSERT INTO "contest_parties" ("contest_id","party_id","candidate_id","is_active","created_at") VALUES('CONT-SEN-FC-2027','party-prp',NULL,1,'2026-11-15 15:41:32');
INSERT INTO "contest_parties" ("contest_id","party_id","candidate_id","is_active","created_at") VALUES('CONT-SEN-FC-2027','party-sdp',NULL,1,'2026-11-15 15:41:32');
INSERT INTO "contest_parties" ("contest_id","party_id","candidate_id","is_active","created_at") VALUES('CONT-SEN-FC-2027','party-ypp',NULL,1,'2026-11-15 15:41:32');
INSERT INTO "contest_parties" ("contest_id","party_id","candidate_id","is_active","created_at") VALUES('CONT-SEN-FC-2027','party-zlp',NULL,1,'2026-11-15 15:41:32');
CREATE TABLE `contests` (
	`id` text PRIMARY KEY NOT NULL,
	`election_id` text NOT NULL,
	`code` text NOT NULL,
	`name` text NOT NULL,
	`contest_type` text NOT NULL,
	`geographic_scope` text NOT NULL,
	`state_code` text,
	`lga_code` text,
	`ward_code` text,
	`constituency_id` text,
	`status` text DEFAULT 'draft' NOT NULL,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	`updated_at` text DEFAULT (datetime('now')) NOT NULL,
	FOREIGN KEY (`election_id`) REFERENCES `elections`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`state_code`) REFERENCES `states`(`code`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`constituency_id`) REFERENCES `constituencies`(`id`) ON UPDATE no action ON DELETE no action
);
INSERT INTO "contests" ("id","election_id","code","name","contest_type","geographic_scope","state_code","lga_code","ward_code","constituency_id","status","created_at","updated_at") VALUES('CONT-PRES-2027','ELEC-GEN-2027','PRES-2027','President of the Federal Republic of Nigeria','presidential','national',NULL,NULL,NULL,NULL,'open','2026-11-15 15:41:32','2026-11-15 15:41:32');
INSERT INTO "contests" ("id","election_id","code","name","contest_type","geographic_scope","state_code","lga_code","ward_code","constituency_id","status","created_at","updated_at") VALUES('CONT-GOV-LA-2027','ELEC-GEN-2027','GOV-LA-2027','Governor of Lagos State','gubernatorial','state','LA',NULL,NULL,NULL,'open','2026-11-15 15:41:32','2026-11-15 15:41:32');
INSERT INTO "contests" ("id","election_id","code","name","contest_type","geographic_scope","state_code","lga_code","ward_code","constituency_id","status","created_at","updated_at") VALUES('CONT-SEN-FC-2027','ELEC-GEN-2027','SEN-FC-2027','Senator for Federal Capital Territory','senatorial','state','FC',NULL,NULL,NULL,'open','2026-11-15 15:41:32','2026-11-15 15:41:32');
CREATE TABLE `elections` (
	`id` text PRIMARY KEY NOT NULL,
	`code` text NOT NULL,
	`name` text NOT NULL,
	`status` text DEFAULT 'draft' NOT NULL,
	`opens_at` text,
	`closes_at` text,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	`updated_at` text DEFAULT (datetime('now')) NOT NULL
);
INSERT INTO "elections" ("id","code","name","status","opens_at","closes_at","created_at","updated_at") VALUES('ELEC-GEN-2027','GEN-2027','2027 Nigeria General Elections','open',NULL,NULL,'2026-11-15 15:41:32','2026-11-15 15:41:32');
CREATE TABLE `parties` (
	`id` text PRIMARY KEY NOT NULL,
	`code` text NOT NULL,
	`name` text NOT NULL,
	`registration_code` text,
	`is_active` integer DEFAULT 1 NOT NULL,
	`display_order` integer DEFAULT 0 NOT NULL,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	`updated_at` text DEFAULT (datetime('now')) NOT NULL
);
INSERT INTO "parties" ("id","code","name","registration_code","is_active","display_order","created_at","updated_at") VALUES('party-a','A','Accord',NULL,1,1,'2026-11-15 15:41:27','2026-11-15 15:41:27');
INSERT INTO "parties" ("id","code","name","registration_code","is_active","display_order","created_at","updated_at") VALUES('party-aa','AA','Action Alliance',NULL,1,2,'2026-11-15 15:41:27','2026-11-15 15:41:27');
INSERT INTO "parties" ("id","code","name","registration_code","is_active","display_order","created_at","updated_at") VALUES('party-aac','AAC','African Action Congress',NULL,1,3,'2026-11-15 15:41:27','2026-11-15 15:41:27');
INSERT INTO "parties" ("id","code","name","registration_code","is_active","display_order","created_at","updated_at") VALUES('party-adc','ADC','African Democratic Congress',NULL,1,4,'2026-11-15 15:41:27','2026-11-15 15:41:27');
INSERT INTO "parties" ("id","code","name","registration_code","is_active","display_order","created_at","updated_at") VALUES('party-adp','ADP','Action Democratic Party',NULL,1,5,'2026-11-15 15:41:27','2026-11-15 15:41:27');
INSERT INTO "parties" ("id","code","name","registration_code","is_active","display_order","created_at","updated_at") VALUES('party-apc','APC','All Progressives Congress',NULL,1,6,'2026-11-15 15:41:27','2026-11-15 15:41:27');
INSERT INTO "parties" ("id","code","name","registration_code","is_active","display_order","created_at","updated_at") VALUES('party-apga','APGA','All Progressives Grand Alliance',NULL,1,7,'2026-11-15 15:41:27','2026-11-15 15:41:27');
INSERT INTO "parties" ("id","code","name","registration_code","is_active","display_order","created_at","updated_at") VALUES('party-apm','APM','Allied Peoples Movement',NULL,1,8,'2026-11-15 15:41:27','2026-11-15 15:41:27');
INSERT INTO "parties" ("id","code","name","registration_code","is_active","display_order","created_at","updated_at") VALUES('party-app','APP','Action Peoples Party',NULL,1,9,'2026-11-15 15:41:27','2026-11-15 15:41:27');
INSERT INTO "parties" ("id","code","name","registration_code","is_active","display_order","created_at","updated_at") VALUES('party-bp','BP','Boot Party',NULL,1,10,'2026-11-15 15:41:27','2026-11-15 15:41:27');
INSERT INTO "parties" ("id","code","name","registration_code","is_active","display_order","created_at","updated_at") VALUES('party-lp','LP','Labour Party',NULL,1,11,'2026-11-15 15:41:27','2026-11-15 15:41:27');
INSERT INTO "parties" ("id","code","name","registration_code","is_active","display_order","created_at","updated_at") VALUES('party-nnpp','NNPP','New Nigeria Peoples Party',NULL,1,12,'2026-11-15 15:41:27','2026-11-15 15:41:27');
INSERT INTO "parties" ("id","code","name","registration_code","is_active","display_order","created_at","updated_at") VALUES('party-nrm','NRM','National Rescue Movement',NULL,1,13,'2026-11-15 15:41:27','2026-11-15 15:41:27');
INSERT INTO "parties" ("id","code","name","registration_code","is_active","display_order","created_at","updated_at") VALUES('party-pdp','PDP','Peoples Democratic Party',NULL,1,14,'2026-11-15 15:41:27','2026-11-15 15:41:27');
INSERT INTO "parties" ("id","code","name","registration_code","is_active","display_order","created_at","updated_at") VALUES('party-prp','PRP','Peoples Redemption Party',NULL,1,15,'2026-11-15 15:41:32','2026-11-15 15:41:32');
INSERT INTO "parties" ("id","code","name","registration_code","is_active","display_order","created_at","updated_at") VALUES('party-sdp','SDP','Social Democratic Party',NULL,1,16,'2026-11-15 15:41:32','2026-11-15 15:41:32');
INSERT INTO "parties" ("id","code","name","registration_code","is_active","display_order","created_at","updated_at") VALUES('party-ypp','YPP','Young Progressives Party',NULL,1,17,'2026-11-15 15:41:32','2026-11-15 15:41:32');
INSERT INTO "parties" ("id","code","name","registration_code","is_active","display_order","created_at","updated_at") VALUES('party-zlp','ZLP','Zenith Labour Party',NULL,1,18,'2026-11-15 15:41:32','2026-11-15 15:41:32');
CREATE TABLE `user_assignments` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`role` text NOT NULL,
	`election_id` text,
	`state_code` text,
	`lga_code` text,
	`ward_code` text,
	`polling_unit_code` text,
	`is_active` integer DEFAULT 1 NOT NULL,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	`created_by` text,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`election_id`) REFERENCES `elections`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`state_code`) REFERENCES `states`(`code`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
INSERT INTO "user_assignments" ("id","user_id","role","election_id","state_code","lga_code","ward_code","polling_unit_code","is_active","created_at","created_by") VALUES('assign-super-admin-01','user-super-admin-01','SUPER_ADMIN','ELEC-GEN-2027',NULL,NULL,NULL,NULL,1,'2026-11-15 15:41:32',NULL);
INSERT INTO "user_assignments" ("id","user_id","role","election_id","state_code","lga_code","ward_code","polling_unit_code","is_active","created_at","created_by") VALUES('assign-state-admin-la','user-state-admin-la','STATE_ADMIN','ELEC-GEN-2027','LA',NULL,NULL,NULL,1,'2026-11-15 15:41:32',NULL);
INSERT INTO "user_assignments" ("id","user_id","role","election_id","state_code","lga_code","ward_code","polling_unit_code","is_active","created_at","created_by") VALUES('assign-state-admin-fc','user-state-admin-fc','STATE_ADMIN','ELEC-GEN-2027','FC',NULL,NULL,NULL,1,'2026-11-15 15:41:32',NULL);
INSERT INTO "user_assignments" ("id","user_id","role","election_id","state_code","lga_code","ward_code","polling_unit_code","is_active","created_at","created_by") VALUES('assign-lga-admin-amac','user-lga-admin-amac','LGA_ADMIN','ELEC-GEN-2027','FC','ABUJAMUNICIPAL02',NULL,NULL,1,'2026-11-15 15:41:32',NULL);
INSERT INTO "user_assignments" ("id","user_id","role","election_id","state_code","lga_code","ward_code","polling_unit_code","is_active","created_at","created_by") VALUES('assign-ward-supervisor-01','user-ward-supervisor-01','WARD_SUPERVISOR','ELEC-GEN-2027','FC','ABUJAMUNICIPAL02','01',NULL,1,'2026-11-15 15:41:32',NULL);
INSERT INTO "user_assignments" ("id","user_id","role","election_id","state_code","lga_code","ward_code","polling_unit_code","is_active","created_at","created_by") VALUES('assign-po-officer-01','user-po-officer-01','ELECTION_OFFICER','ELEC-GEN-2027','FC','ABUJAMUNICIPAL02','01','001',1,'2026-11-15 15:41:32',NULL);
CREATE TABLE `users` (
	`id` text PRIMARY KEY NOT NULL,
	`login_id` text NOT NULL,
	`full_name` text NOT NULL,
	`account_status` text DEFAULT 'active' NOT NULL,
	`must_change_password` integer DEFAULT 1 NOT NULL,
	`can_provision_users` integer DEFAULT 0 NOT NULL,
	`provisioned_by` text,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	`updated_at` text DEFAULT (datetime('now')) NOT NULL
);
INSERT INTO "users" ("id","login_id","full_name","account_status","must_change_password","can_provision_users","provisioned_by","created_at","updated_at") VALUES('user-super-admin-01','admin.super','System Super Administrator','active',0,1,NULL,'2026-11-15 15:41:32','2026-11-15 15:41:32');
INSERT INTO "users" ("id","login_id","full_name","account_status","must_change_password","can_provision_users","provisioned_by","created_at","updated_at") VALUES('user-state-admin-la','admin.state.lagos','Lagos State Resident Electoral Admin','active',0,1,NULL,'2026-11-15 15:41:32','2026-11-15 15:41:32');
INSERT INTO "users" ("id","login_id","full_name","account_status","must_change_password","can_provision_users","provisioned_by","created_at","updated_at") VALUES('user-state-admin-fc','admin.state.fct','FCT Resident Electoral Admin','active',0,1,NULL,'2026-11-15 15:41:32','2026-11-15 15:41:32');
INSERT INTO "users" ("id","login_id","full_name","account_status","must_change_password","can_provision_users","provisioned_by","created_at","updated_at") VALUES('user-lga-admin-amac','admin.lga.amac','AMAC Electoral Officer Admin','active',0,1,NULL,'2026-11-15 15:41:32','2026-11-15 15:41:32');
INSERT INTO "users" ("id","login_id","full_name","account_status","must_change_password","can_provision_users","provisioned_by","created_at","updated_at") VALUES('user-ward-supervisor-01','supervisor.ward.01','Ward Supervisory Presiding Officer 01','active',0,0,NULL,'2026-11-15 15:41:32','2026-11-15 15:41:32');
INSERT INTO "users" ("id","login_id","full_name","account_status","must_change_password","can_provision_users","provisioned_by","created_at","updated_at") VALUES('user-po-officer-01','po.amac.pu001','Presiding Officer 001','active',0,0,NULL,'2026-11-15 15:41:32','2026-11-15 15:41:32');
CREATE TABLE `result_corrections` (
	`id` text PRIMARY KEY NOT NULL,
	`submission_id` text NOT NULL,
	`contest_id` text NOT NULL,
	`super_admin_id` text NOT NULL,
	`previous_revision` integer NOT NULL,
	`new_revision` integer NOT NULL,
	`original_figures_json` text NOT NULL,
	`modified_figures_json` text NOT NULL,
	`diff_summary` text NOT NULL,
	`reason` text NOT NULL,
	`incident_reference` text,
	`corrected_at` text DEFAULT (datetime('now')) NOT NULL,
	FOREIGN KEY (`submission_id`) REFERENCES `result_submissions`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`contest_id`) REFERENCES `contests`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`super_admin_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
CREATE TABLE `result_submissions` (
	`id` text PRIMARY KEY NOT NULL,
	`contest_id` text NOT NULL,
	`state_code` text NOT NULL,
	`lga_code` text NOT NULL,
	`ward_code` text NOT NULL,
	`polling_unit_code` text NOT NULL,
	`submitted_by` text NOT NULL,
	`confirmation_code` text NOT NULL,
	`revision` integer DEFAULT 1 NOT NULL,
	`is_active` integer DEFAULT 1 NOT NULL,
	`status` text DEFAULT 'submitted' NOT NULL,
	`registered_voters` integer NOT NULL,
	`accredited_voters` integer NOT NULL,
	`ballots_issued` integer,
	`ballots_unused` integer,
	`spoiled_ballots` integer,
	`rejected_ballots` integer NOT NULL,
	`total_valid_votes` integer NOT NULL,
	`total_votes_cast` integer NOT NULL,
	`figures_json` text NOT NULL,
	`server_timestamp` text DEFAULT (datetime('now')) NOT NULL,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	`updated_at` text DEFAULT (datetime('now')) NOT NULL,
	FOREIGN KEY (`contest_id`) REFERENCES `contests`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`state_code`) REFERENCES `states`(`code`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`submitted_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
CREATE TABLE `submission_party_votes` (
	`id` text PRIMARY KEY NOT NULL,
	`submission_id` text NOT NULL,
	`party_id` text NOT NULL,
	`candidate_id` text,
	`vote_count` integer NOT NULL,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	FOREIGN KEY (`submission_id`) REFERENCES `result_submissions`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`party_id`) REFERENCES `parties`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`candidate_id`) REFERENCES `candidates`(`id`) ON UPDATE no action ON DELETE no action
);
CREATE TABLE `evidence_files` (
	`id` text PRIMARY KEY NOT NULL,
	`submission_id` text,
	`object_key` text NOT NULL,
	`evidence_type` text NOT NULL,
	`mime_type` text NOT NULL,
	`file_size_bytes` integer NOT NULL,
	`sha256` text,
	`duration_seconds` integer,
	`verification_status` text DEFAULT 'verified' NOT NULL,
	`latitude` real,
	`longitude` real,
	`accuracy_meters` real,
	`uploaded_by` text NOT NULL,
	`contest_id` text,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	`verified_at` text,
	FOREIGN KEY (`submission_id`) REFERENCES `result_submissions`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`uploaded_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`contest_id`) REFERENCES `contests`(`id`) ON UPDATE no action ON DELETE no action
);
CREATE TABLE `evidence_upload_sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`object_key` text NOT NULL,
	`purpose` text NOT NULL,
	`content_type` text NOT NULL,
	`max_bytes` integer NOT NULL,
	`is_multipart` integer DEFAULT 0 NOT NULL,
	`upload_id` text,
	`total_parts` integer DEFAULT 0,
	`uploaded_bytes` integer DEFAULT 0,
	`state_code` text NOT NULL,
	`lga_code` text NOT NULL,
	`ward_code` text NOT NULL,
	`polling_unit_code` text NOT NULL,
	`contest_id` text,
	`requested_by` text NOT NULL,
	`status` text DEFAULT 'granted' NOT NULL,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	`expires_at` text NOT NULL,
	FOREIGN KEY (`state_code`) REFERENCES `states`(`code`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`contest_id`) REFERENCES `contests`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`requested_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
CREATE TABLE `admin_notifications` (
	`id` text PRIMARY KEY NOT NULL,
	`recipient_role` text NOT NULL,
	`state_code` text,
	`lga_code` text,
	`ward_code` text,
	`submission_id` text,
	`contest_id` text,
	`notification_type` text DEFAULT 'RESULT_SUBMITTED' NOT NULL,
	`title` text NOT NULL,
	`message` text NOT NULL,
	`payload_json` text NOT NULL,
	`is_read` integer DEFAULT 0 NOT NULL,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	FOREIGN KEY (`submission_id`) REFERENCES `result_submissions`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`contest_id`) REFERENCES `contests`(`id`) ON UPDATE no action ON DELETE cascade
);
CREATE TABLE `audit_events` (
	`id` text PRIMARY KEY NOT NULL,
	`actor_id` text,
	`action` text NOT NULL,
	`entity_type` text NOT NULL,
	`entity_id` text NOT NULL,
	`request_id` text,
	`before_json` text,
	`after_json` text,
	`reason` text,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	FOREIGN KEY (`actor_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
CREATE TABLE `idempotency_keys` (
	`actor_id` text NOT NULL,
	`operation` text NOT NULL,
	`idempotency_key` text NOT NULL,
	`request_hash` text NOT NULL,
	`response_status` integer,
	`response_json` text,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	`expires_at` text NOT NULL,
	PRIMARY KEY(`actor_id`, `operation`, `idempotency_key`)
);
CREATE TABLE `outbox_events` (
	`id` text PRIMARY KEY NOT NULL,
	`event_type` text NOT NULL,
	`aggregate_type` text NOT NULL,
	`aggregate_id` text NOT NULL,
	`payload_json` text NOT NULL,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	`published_at` text,
	`attempts` integer DEFAULT 0 NOT NULL
);
DELETE FROM sqlite_sequence;
INSERT INTO "sqlite_sequence" ("name","seq") VALUES('d1_migrations',1);
CREATE INDEX `idx_lgas_state` ON `lgas` (`state_code`);
CREATE INDEX `idx_lgas_name` ON `lgas` (`state_code`,`name`);
CREATE UNIQUE INDEX `polling_units_delimitation_code_unique` ON `polling_units` (`delimitation_code`);
CREATE INDEX `idx_pu_geography` ON `polling_units` (`state_code`,`lga_code`,`ward_code`,`is_active`);
CREATE INDEX `idx_pu_delimitation` ON `polling_units` (`delimitation_code`);
CREATE UNIQUE INDEX `states_name_unique` ON `states` (`name`);
CREATE INDEX `idx_wards_state_lga` ON `wards` (`state_code`,`lga_code`);
CREATE INDEX `idx_wards_name` ON `wards` (`state_code`,`lga_code`,`name`);
CREATE UNIQUE INDEX `uq_contest_party_candidate` ON `candidates` (`contest_id`,`party_id`);
CREATE UNIQUE INDEX `constituencies_code_unique` ON `constituencies` (`code`);
CREATE INDEX `idx_contest_parties_lookup` ON `contest_parties` (`contest_id`,`is_active`);
CREATE UNIQUE INDEX `contests_code_unique` ON `contests` (`code`);
CREATE INDEX `idx_contests_election` ON `contests` (`election_id`,`status`);
CREATE INDEX `idx_contests_scope` ON `contests` (`geographic_scope`,`state_code`);
CREATE UNIQUE INDEX `elections_code_unique` ON `elections` (`code`);
CREATE UNIQUE INDEX `parties_code_unique` ON `parties` (`code`);
CREATE INDEX `idx_parties_active_order` ON `parties` (`is_active`,`display_order`,`code`);
CREATE INDEX `idx_assignments_user_role` ON `user_assignments` (`user_id`,`role`,`is_active`);
CREATE INDEX `idx_assignments_scope` ON `user_assignments` (`role`,`state_code`,`lga_code`,`ward_code`,`polling_unit_code`);
CREATE UNIQUE INDEX `users_login_id_unique` ON `users` (`login_id`);
CREATE INDEX `idx_users_login_id` ON `users` (`login_id`);
CREATE INDEX `idx_users_status` ON `users` (`account_status`);
CREATE INDEX `idx_corrections_submission` ON `result_corrections` (`submission_id`);
CREATE INDEX `idx_corrections_admin` ON `result_corrections` (`super_admin_id`);
CREATE UNIQUE INDEX `result_submissions_confirmation_code_unique` ON `result_submissions` (`confirmation_code`);
CREATE UNIQUE INDEX `uq_active_pu_contest_submission` ON `result_submissions` (`contest_id`,`state_code`,`lga_code`,`ward_code`,`polling_unit_code`);
CREATE INDEX `idx_submissions_contest_status` ON `result_submissions` (`contest_id`,`is_active`,`status`);
CREATE INDEX `idx_submissions_scope` ON `result_submissions` (`state_code`,`lga_code`,`ward_code`,`polling_unit_code`);
CREATE INDEX `idx_submissions_submitted_by` ON `result_submissions` (`submitted_by`);
CREATE UNIQUE INDEX `uq_submission_party` ON `submission_party_votes` (`submission_id`,`party_id`);
CREATE INDEX `idx_party_votes_sum` ON `submission_party_votes` (`party_id`,`vote_count`);
CREATE UNIQUE INDEX `evidence_files_object_key_unique` ON `evidence_files` (`object_key`);
CREATE INDEX `idx_evidence_submission` ON `evidence_files` (`submission_id`);
CREATE INDEX `idx_evidence_uploaded_by` ON `evidence_files` (`uploaded_by`);
CREATE INDEX `idx_evidence_contest` ON `evidence_files` (`contest_id`);
CREATE UNIQUE INDEX `evidence_upload_sessions_object_key_unique` ON `evidence_upload_sessions` (`object_key`);
CREATE INDEX `idx_sessions_user_status` ON `evidence_upload_sessions` (`requested_by`,`status`,`expires_at`);
CREATE INDEX `idx_sessions_pu` ON `evidence_upload_sessions` (`state_code`,`lga_code`,`ward_code`,`polling_unit_code`);
CREATE INDEX `idx_notifications_scope` ON `admin_notifications` (`recipient_role`,`state_code`,`lga_code`,`ward_code`,`is_read`);
CREATE INDEX `idx_notifications_submission` ON `admin_notifications` (`submission_id`);
CREATE INDEX `idx_audit_entity` ON `audit_events` (`entity_type`,`entity_id`,`created_at`);
CREATE INDEX `idx_audit_actor` ON `audit_events` (`actor_id`,`created_at`);
CREATE INDEX `idx_audit_action` ON `audit_events` (`action`,`created_at`);
CREATE INDEX `idx_idempotency_expires` ON `idempotency_keys` (`expires_at`);
CREATE INDEX `idx_outbox_pending` ON `outbox_events` (`published_at`,`created_at`);
CREATE INDEX `idx_outbox_aggregate` ON `outbox_events` (`aggregate_type`,`aggregate_id`);
