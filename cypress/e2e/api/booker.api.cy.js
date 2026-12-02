// =====================================================================
// Module : API — Restful Booker (CRUD de réservations protégé par un jeton)
// Story Jira : QAP-70 — Bonus : Restful Booker et un test piloté par un CSV
// Epic Jira  : QAP-111 — Référentiel des cas de test API – Restful Booker
// Données    : cypress/fixtures/booker-data.json
//
// Différences avec Automation Exercise (cy.api) :
//   - on envoie du JSON (pas de form: true) ;
//   - l'adresse est complète : ce n'est pas le baseUrl du projet ;
//   - le code HTTP compte vraiment : on vérifie res.status ;
//   - PUT, PATCH et DELETE demandent l'en-tête "Cookie: token=<jeton>".
//
// Chaque test crée sa propre réservation. Le afterEach supprime toutes les
// réservations créées, même si le test échoue (rien ne reste sur le serveur).
// =====================================================================
import data from "../../fixtures/booker-data.json";

let token; // jeton admin, obtenu une fois dans before()
let created = []; // identifiants des réservations créées par le test en cours

// Envoie une requête à Restful Booker. Avec un jeton : en-tête Cookie (≈ onglet Headers de Postman).
const booker = (method, path, { body, token: t } = {}) =>
  cy.request({
    method,
    url: `${data.baseUrl}${path}`,
    body,
    headers: { Accept: "application/json", ...(t ? { Cookie: `token=${t}` } : {}) },
    failOnStatusCode: false,
  });

// Vérifications immédiates : cy.request ne renvoie pas de nouvelle réponse,
// inutile de réessayer l'assertion pendant 15 s comme avec .should()
const expectStatus = (expected) => (res) => expect(res.status, "code HTTP").to.eq(expected);
const expectBody = (expected) => (res) => expect(res.body, "réservation").to.deep.eq(expected);

// Crée une réservation et garde son identifiant pour le nettoyage
const createBooking = (booking = data.booking) =>
  booker("POST", "/booking", { body: booking }).then((res) => {
    if (res.body && res.body.bookingid) created.push(res.body.bookingid);
    return res;
  });

// Crée la réservation de référence et rend seulement son identifiant
const createBookingId = () =>
  createBooking().then((res) => {
    expect(res.status, "création de la réservation").to.eq(data.create.status);
    return res.body.bookingid;
  });

describe("API - Restful Booker", { tags: ["@regression", "@api"] }, () => {
  before(() => {
    booker("POST", "/auth", { body: data.credentials.valid }).then((res) => {
      token = res.body.token; // ≈ pm.environment.set("token", ...)
    });
  });

  beforeEach(() => {
    created = [];
  });

  afterEach(() => {
    // Nettoyage : réponse ignorée (une réservation déjà supprimée répond 405)
    created.forEach((id) => booker("DELETE", `/booking/${id}`, { token }));
  });

  // ---------------------------------------------------------------
  // QAP-112 · RB01 — Obtenir un jeton                  · Positif · Haute · smoke
  // ---------------------------------------------------------------
  it(`[${data.auth.valid.jira}] ${data.auth.valid.case}`, { tags: "@smoke" }, () => {
    booker("POST", "/auth", { body: data.credentials.valid }).then(({ status, body }) => {
      expect(status, "code HTTP").to.eq(200);
      expect(body.token, "jeton").to.be.a("string").and.not.be.empty;
    });
  });

  // ---------------------------------------------------------------
  // QAP-113 · RB01-N1 — Mauvais identifiants            · Négatif · Haute
  // Bug connu QAP-126 : l'API répond 200 au lieu de 401.
  // Quarantaine : @known-bug (npm run test:known-bugs), retries: 0.
  // ---------------------------------------------------------------
  it(
    `[${data.auth.invalid.jira}] ${data.auth.invalid.case}`,
    { tags: "@known-bug", retries: 0 },
    () => {
      booker("POST", "/auth", { body: data.credentials.invalid }).then(({ status, body }) => {
        // D'abord ce qui marche : aucun jeton n'est donné
        expect(body, "corps").not.to.have.property("token");
        expect(body.reason).to.eq(data.auth.invalid.reason);
        // Puis le défaut : le code HTTP devrait annoncer l'échec
        expect(status, "code HTTP").to.eq(data.auth.invalid.status);
      });
    }
  );

  // ---------------------------------------------------------------
  // QAP-114 · RB02 — Créer une réservation              · Positif · Haute
  // ---------------------------------------------------------------
  it(`[${data.create.jira}] ${data.create.case}`, () => {
    createBooking().then(({ status, body }) => {
      expect(status, "code HTTP").to.eq(data.create.status);
      expect(body.bookingid, "bookingid").to.be.a("number");
      expect(body.booking, "réservation renvoyée").to.deep.eq(data.booking);
    });
  });

  // ---------------------------------------------------------------
  // QAP-115 · RB03 — Lire une réservation               · Positif · Haute
  // ---------------------------------------------------------------
  it(`[${data.read.jira}] ${data.read.case}`, () => {
    createBookingId().then((id) => {
      booker("GET", `/booking/${id}`).then(({ status, body }) => {
        expect(status, "code HTTP").to.eq(200);
        expect(body, "réservation enregistrée").to.deep.eq(data.booking);
      });
    });
  });

  // ---------------------------------------------------------------
  // QAP-116 · RB03-N1 — Réservation inexistante         · Négatif · Moyenne
  // ---------------------------------------------------------------
  it(`[${data.readUnknown.jira}] ${data.readUnknown.case}`, () => {
    booker("GET", `/booking/${data.readUnknown.id}`)
      .then(expectStatus(data.readUnknown.status));
  });

  // ---------------------------------------------------------------
  // QAP-117 · RB04 — Modifier avec le jeton (PUT) + relecture · Positif · Haute
  // ---------------------------------------------------------------
  it(`[${data.update.jira}] ${data.update.case}`, () => {
    const updated = { ...data.booking, ...data.update.changes };

    createBookingId().then((id) => {
      booker("PUT", `/booking/${id}`, { body: updated, token }).then(({ status, body }) => {
        expect(status, "code HTTP").to.eq(200);
        expect(body, "réservation modifiée").to.deep.eq(updated);
      });
      // « 200 » prouve seulement que le serveur a répondu : on relit
      booker("GET", `/booking/${id}`).then(expectBody(updated));
    });
  });

  // ---------------------------------------------------------------
  // QAP-118 · RB04-N1 — Modifier sans jeton / mauvais jeton · Négatif · Haute
  // Un test par ligne de booker-data.json → "updateForbidden"
  // ---------------------------------------------------------------
  data.updateForbidden.forEach((row) => {
    it(`[${row.jira}] ${row.case}`, () => {
      const updated = { ...data.booking, ...data.update.changes };

      createBookingId().then((id) => {
        booker("PUT", `/booking/${id}`, { body: updated, token: row.token })
          .then(expectStatus(row.status));
        // La réservation n'a pas changé
        booker("GET", `/booking/${id}`).then(expectBody(data.booking));
      });
    });
  });

  // ---------------------------------------------------------------
  // QAP-119 · RB05 — Modification partielle (PATCH)     · Positif · Moyenne
  // ---------------------------------------------------------------
  it(`[${data.patch.jira}] ${data.patch.case}`, () => {
    createBookingId().then((id) => {
      booker("PATCH", `/booking/${id}`, { body: data.patch.changes, token }).then(
        ({ status, body }) => {
          expect(status, "code HTTP").to.eq(200);
          // Seul le champ envoyé change, les autres restent
          expect(body).to.deep.eq({ ...data.booking, ...data.patch.changes });
        }
      );
    });
  });

  // ---------------------------------------------------------------
  // QAP-120 · RB06 — Supprimer avec le jeton, puis relire · Positif · Haute
  // Note : l'API répond 201 à une suppression (documenté dans QAP-111)
  // ---------------------------------------------------------------
  it(`[${data.delete.jira}] ${data.delete.case}`, () => {
    createBookingId().then((id) => {
      booker("DELETE", `/booking/${id}`, { token }).then(expectStatus(data.delete.status));
      booker("GET", `/booking/${id}`).then(expectStatus(data.delete.statusAfter));
    });
  });

  // ---------------------------------------------------------------
  // QAP-121 · RB06-N1 — Supprimer sans jeton            · Négatif · Haute
  // ---------------------------------------------------------------
  it(`[${data.deleteForbidden.jira}] ${data.deleteForbidden.case}`, () => {
    createBookingId().then((id) => {
      booker("DELETE", `/booking/${id}`).then(expectStatus(data.deleteForbidden.status));
      // La réservation existe toujours
      booker("GET", `/booking/${id}`).then(expectStatus(200));
    });
  });

  // ---------------------------------------------------------------
  // Réservations invalides — booker-data.json → "invalidBookings"
  //   QAP-122 · RB02-N1 — sans firstname        (bug QAP-127 : 500 au lieu de 400)
  //   QAP-123 · RB02-N2 — départ avant l'arrivée (bug QAP-128 : 200 au lieu de 400)
  //   QAP-124 · RB02-N3 — prix négatif           (bug QAP-128 : 200 au lieu de 400)
  // Quarantaine : @known-bug, retries: 0. Si l'API crée la réservation par erreur,
  // createBooking garde son identifiant et le afterEach la supprime.
  // ---------------------------------------------------------------
  data.invalidBookings.forEach((row) => {
    it(`[${row.jira}] ${row.case}`, { tags: "@known-bug", retries: 0 }, () => {
      const booking = { ...data.booking, ...row.changes };
      row.remove.forEach((field) => delete booking[field]);

      createBooking(booking).then(expectStatus(row.status));
    });
  });
});
