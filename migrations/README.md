# Migracje

Do dziś zmiany schematu były robione ręcznie na produkcji, bez śladu w repo — jedyne źródło prawdy o strukturze bazy to była sama baza. `../schema.sql` to snapshot tego stanu (wygenerowany z `SHOW CREATE TABLE`, wszystkie 3 gildie dzielą jedną fizyczną bazę `s25345_pickemdb`).

Od teraz każda zmiana schematu produkcyjnego powinna:

1. Mieć plik w tym folderze: `NNNN_krotki_opis.sql` (numer kolejny, cztery cyfry, np. `0001_add_index_matches_guild_phase.sql`).
2. Zawierać sam `ALTER TABLE` / `CREATE TABLE` / itp. — bez transakcji wokół (MySQL i tak nie robi DDL transakcyjnie).
3. Być poprzedzona pełnym backupem (`handlers/admin/backupDatabase.js` już to robi) — **zawsze przed wykonaniem, nie po**.
4. Po wykonaniu na produkcji: zaktualizować `../schema.sql` (albo ręcznie, albo przez ponowne `SHOW CREATE TABLE`), żeby snapshot nie rozjechał się z rzeczywistością.

## Migracja dogoniająca (0017)

Punkt 1 powyżej obowiązuje od 2026-07-02, ale siedem zmian go ominęło — weszły na produkcję ręcznym `ALTER TABLE` w sierpniu 2026 (kolumna `lock_override`, cztery kolumny autostartu z indeksem, oraz zmiana `picked_by` na dopuszczającą NULL). Wyszło to na jaw 2026-12-20, przy odświeżaniu `../schema.sql`: baza odtworzona od zera z samych migracji nie miała tych siedmiu rzeczy.

`0017_dogonienie_recznych_zmian.sql` to nadrabia. Jest jedyną migracją w tym folderze, która **jest odporna na powtórzenie** — każdy krok pyta najpierw `information_schema` i wykonuje się tylko wtedy, gdy trzeba. Wynika to z jej zadania: wchodzi na bazę, o której nie wiadomo, czy zmiany już ma. Na produkcji nie zmienia nic (sprawdzone), na świeżej bazie dokłada komplet.

MySQL 8.0 nie zna `ADD COLUMN IF NOT EXISTS` — to składnia MariaDB — więc warunek realizuje zestaw `SET` / `PREPARE` / `EXECUTE`. Procedury składowanej świadomie nie użyto: wymagałaby `DELIMITER`, który jest poleceniem klienta, nie serwera, i plik przestałby się wklejać bez zmian do dowolnego narzędzia.

Zgodność migracji ze zrzutem pilnuje `../test/migracja0017.test.js`, a to, czy zrzut nadąża za migracjami w ogóle — `../test/schemaMigracje.test.js`.

Nie ma tu (jeszcze) automatycznego runnera migracji — to jest tylko konwencja porządkująca, żeby zmiany schematu miały ślad w git zamiast istnieć wyłącznie w historii `ALTER TABLE` na serwerze.
