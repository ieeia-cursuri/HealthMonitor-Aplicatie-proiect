-- =====================================================================
-- HealthMonitor DB - functii, proceduri si triggere (PL/pgSQL)
-- Anexa A a indrumarului "Aplicatia web HealthMonitor": scriptul provine din
-- proiectul HealthMonitor DB (github.com/ieeia-cursuri/HealthMonitor-DataBase-proiect).
-- HealthMonitor DB, lucrarea 12. Script idempotent: CREATE OR REPLACE / DROP ... IF EXISTS.
-- Se ruleaza dupa 01..04 (triggerele se creeaza dupa generator; alarmele
-- pentru masuratorile deja existente se creeaza la sfarsit, sectiunea 5).
-- =====================================================================

-- 1. Trigger BEFORE INSERT: respinge valorile imposibile fizic ---------
CREATE OR REPLACE FUNCTION trg_valideaza_masurare() RETURNS trigger AS $$
DECLARE
    p parametri%ROWTYPE;
BEGIN
    SELECT * INTO p FROM parametri WHERE id = NEW.parametru_id;
    IF NEW.valoare NOT BETWEEN p.val_min_fizic AND p.val_max_fizic THEN
        RAISE EXCEPTION 'Valoare % % imposibila pentru %, domeniu [% - %]',
              NEW.valoare, p.unitate, p.cod, p.val_min_fizic, p.val_max_fizic;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS masuratori_valideaza ON masuratori;
CREATE TRIGGER masuratori_valideaza
    BEFORE INSERT OR UPDATE OF valoare ON masuratori
    FOR EACH ROW EXECUTE FUNCTION trg_valideaza_masurare();

-- 2. Trigger AFTER INSERT: genereaza alarma la depasirea pragurilor ------
CREATE OR REPLACE FUNCTION trg_genereaza_alarma() RETURNS trigger AS $$
DECLARE
    p parametri%ROWTYPE;
BEGIN
    SELECT * INTO p FROM parametri WHERE id = NEW.parametru_id;
    IF NEW.valoare < p.prag_min THEN
        INSERT INTO alarme (masuratoare_id, tip) VALUES (NEW.id, 'SUB_PRAG');
    ELSIF NEW.valoare > p.prag_max THEN
        INSERT INTO alarme (masuratoare_id, tip) VALUES (NEW.id, 'PESTE_PRAG');
    END IF;
    RETURN NULL;          -- pentru AFTER, valoarea returnata este ignorata
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS masuratori_alarma ON masuratori;
CREATE TRIGGER masuratori_alarma
    AFTER INSERT ON masuratori
    FOR EACH ROW EXECUTE FUNCTION trg_genereaza_alarma();

-- 3. Functie: scorul de risc al unui pacient --------------------------
--    procentul de valori anormale din ultimele p_ore ore
CREATE OR REPLACE FUNCTION fn_scor_risc(p_pacient_id integer, p_ore integer DEFAULT 24)
RETURNS numeric AS $$
    SELECT coalesce(round(100.0 * count(*) FILTER (WHERE m.valoare NOT BETWEEN p.prag_min AND p.prag_max)
                          / nullif(count(*), 0), 1), 0)
    FROM masuratori m
    JOIN parametri p ON p.id = m.parametru_id
    WHERE m.pacient_id = p_pacient_id
      AND m.masurat_la >= now() - make_interval(hours => p_ore);
$$ LANGUAGE sql STABLE;

-- 4. Procedura: inregistreaza o masuratoare venita de la un dispozitiv --
--    Dispozitivul trimite doar seria, codul parametrului si valoarea;
--    baza de date afla singura pacientul si verifica asocierile.
CREATE OR REPLACE PROCEDURE sp_inregistreaza_masurare(
    p_serie      varchar,
    p_cod_param  varchar,
    p_valoare    numeric,
    p_moment     timestamptz DEFAULT now())
AS $$
DECLARE
    v_disp  dispozitive%ROWTYPE;
    v_param integer;
BEGIN
    SELECT * INTO v_disp FROM dispozitive WHERE serie = p_serie;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Dispozitiv necunoscut: %', p_serie;
    END IF;
    IF NOT v_disp.activ OR v_disp.pacient_id IS NULL THEN
        RAISE EXCEPTION 'Dispozitivul % nu este activ / asignat', p_serie;
    END IF;

    SELECT dp.parametru_id INTO v_param
    FROM dispozitiv_parametri dp
    JOIN parametri p ON p.id = dp.parametru_id
    WHERE dp.dispozitiv_id = v_disp.id AND p.cod = p_cod_param;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Dispozitivul % nu masoara parametrul %', p_serie, p_cod_param;
    END IF;

    INSERT INTO masuratori (pacient_id, dispozitiv_id, parametru_id, valoare, masurat_la)
    VALUES (v_disp.pacient_id, v_disp.id, v_param, p_valoare, p_moment);
END;
$$ LANGUAGE plpgsql;

-- 5. Alarmele pentru masuratorile introduse inainte de crearea triggerului
--    (de exemplu, de generatorul din lucrarea 6). NOT EXISTS face pasul idempotent.
INSERT INTO alarme (masuratoare_id, tip, generata_la)
SELECT m.id,
       CASE WHEN m.valoare < p.prag_min THEN 'SUB_PRAG' ELSE 'PESTE_PRAG' END,
       m.masurat_la
FROM masuratori m JOIN parametri p ON p.id = m.parametru_id
WHERE m.valoare NOT BETWEEN p.prag_min AND p.prag_max
  AND NOT EXISTS (SELECT 1 FROM alarme a WHERE a.masuratoare_id = m.id);

-- 6. Auditul modificarilor din tabelul pacienti -------------------------
--    Tabelul de audit nu are cheie straina spre pacienti: istoricul trebuie
--    sa ramana si dupa stergerea pacientului.
CREATE TABLE IF NOT EXISTS audit_pacienti (
    id             bigint      GENERATED ALWAYS AS IDENTITY,
    pacient_id     integer     NOT NULL,
    operatie       varchar(6)  NOT NULL,
    utilizator     text        NOT NULL DEFAULT current_user,
    moment         timestamptz NOT NULL DEFAULT now(),
    valoare_veche  jsonb,
    valoare_noua   jsonb,
    CONSTRAINT pk_audit_pacienti PRIMARY KEY (id)
);

CREATE OR REPLACE FUNCTION trg_audit_pacienti() RETURNS trigger AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        INSERT INTO audit_pacienti (pacient_id, operatie, valoare_noua)
        VALUES (NEW.id, TG_OP, to_jsonb(NEW));
        RETURN NEW;
    ELSIF TG_OP = 'UPDATE' THEN
        IF NEW IS DISTINCT FROM OLD THEN      -- nu se scrie nimic daca nu s-a schimbat nimic
            INSERT INTO audit_pacienti (pacient_id, operatie, valoare_veche, valoare_noua)
            VALUES (NEW.id, TG_OP, to_jsonb(OLD), to_jsonb(NEW));
        END IF;
        RETURN NEW;
    ELSE                                      -- DELETE
        INSERT INTO audit_pacienti (pacient_id, operatie, valoare_veche)
        VALUES (OLD.id, TG_OP, to_jsonb(OLD));
        RETURN OLD;
    END IF;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS pacienti_audit ON pacienti;
CREATE TRIGGER pacienti_audit
    AFTER INSERT OR UPDATE OR DELETE ON pacienti
    FOR EACH ROW EXECUTE FUNCTION trg_audit_pacienti();

-- 7. Procedura: confirmarea unei alarme, doar de catre medicul curant ----
CREATE OR REPLACE PROCEDURE sp_confirma_alarma(p_alarma_id bigint, p_medic_id integer)
AS $$
DECLARE
    v_medic_curant integer;
    v_confirmata   timestamptz;
BEGIN
    SELECT pc.medic_id, a.confirmata_la
    INTO v_medic_curant, v_confirmata
    FROM alarme a
    JOIN masuratori m ON m.id  = a.masuratoare_id
    JOIN pacienti  pc ON pc.id = m.pacient_id
    WHERE a.id = p_alarma_id
    FOR UPDATE OF a;                          -- blocheaza alarma pana la sfarsitul tranzactiei
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Alarma % nu exista', p_alarma_id;
    END IF;
    IF v_confirmata IS NOT NULL THEN
        RAISE EXCEPTION 'Alarma % a fost deja confirmata', p_alarma_id;
    END IF;
    IF v_medic_curant <> p_medic_id THEN
        RAISE EXCEPTION 'Medicul % nu este medicul curant al pacientului (medic curant: %)',
              p_medic_id, v_medic_curant;
    END IF;

    UPDATE alarme
    SET confirmata_de = p_medic_id, confirmata_la = now()
    WHERE id = p_alarma_id;
END;
$$ LANGUAGE plpgsql;

-- 8. Functie: tensiunea arteriala ca text "135/85", la ultimul moment <= p_moment
CREATE OR REPLACE FUNCTION fn_tensiune_text(p_pacient_id integer,
                                            p_moment timestamptz DEFAULT now())
RETURNS text AS $$
    SELECT round(s.valoare)::text || '/' || round(d.valoare)::text
    FROM masuratori s
    JOIN parametri ps ON ps.id = s.parametru_id AND ps.cod = 'BP_SYS'
    JOIN masuratori d ON d.pacient_id = s.pacient_id AND d.masurat_la = s.masurat_la
    JOIN parametri pd ON pd.id = d.parametru_id AND pd.cod = 'BP_DIA'
    WHERE s.pacient_id = p_pacient_id
      AND s.masurat_la <= p_moment
    ORDER BY s.masurat_la DESC
    LIMIT 1;
$$ LANGUAGE sql STABLE;
