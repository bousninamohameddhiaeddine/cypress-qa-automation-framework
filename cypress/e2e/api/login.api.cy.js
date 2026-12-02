// =====================================================================
// Module : API — vérification de la connexion (POST /api/verifyLogin)
// Story Jira : QAP-69 — Rédiger et automatiser les cas de test d'API
// Epic Jira  : QAP-90 — Référentiel des cas de test API
// Données    : cypress/fixtures/api-data.json → "verifyLogin"
// (API09, DELETE sur verifyLogin, est dans products.api.cy.js avec les autres
//  méthodes non autorisées)
// =====================================================================
import data from "../../fixtures/api-data.json";

describe("API - Connexion", { tags: ["@regression", "@api"] }, () => {
  // ---------------------------------------------------------------
  // QAP-99 · API07 — Identifiants valides · Positif · Haute
  // Compte de test partagé : identifiants lus avec cy.env() (jamais dans le JSON)
  // ---------------------------------------------------------------
  it(`[${data.verifyLogin.valid.jira}] ${data.verifyLogin.valid.case}`, () => {
    const row = data.verifyLogin.valid;
    cy.env(["userEmail", "userPassword"], { log: false }).then((env) => {
      cy.api("POST", "/api/verifyLogin", { email: env.userEmail, password: env.userPassword }).then(
        ({ body }) => {
          expect(body.responseCode, "responseCode").to.eq(row.responseCode);
          expect(body.message).to.eq(row.message);
        }
      );
    });
  });

  // ---------------------------------------------------------------
  // Cas négatifs — api-data.json → "verifyLogin.invalid"
  //   QAP-96 · API08 — Sans courriel           · Négatif · Moyenne
  //   QAP-98 · API10 — Compte inexistant       · Négatif · Haute
  // ---------------------------------------------------------------
  data.verifyLogin.invalid.forEach((row) => {
    it(`[${row.jira}] ${row.case}`, () => {
      cy.api("POST", "/api/verifyLogin", row.body).then(({ body }) => {
        expect(body.responseCode, "responseCode").to.eq(row.responseCode);
        expect(body.message).to.contain(row.message);
      });
    });
  });
});
