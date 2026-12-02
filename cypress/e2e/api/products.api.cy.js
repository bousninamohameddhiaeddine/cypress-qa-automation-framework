// =====================================================================
// Module : API — produits, marques et recherche
// Story Jira : QAP-69 — Rédiger et automatiser les cas de test d'API
// Epic Jira  : QAP-90 — Référentiel des cas de test API
// Données    : cypress/fixtures/api-data.json
//
// Note QA : cette API répond TOUJOURS avec le code HTTP 200, même en cas d'erreur.
// Le vrai code est dans le corps : body.responseCode (400, 404, 405...).
// On vérifie donc body.responseCode et body.message.
// =====================================================================
import data from "../../fixtures/api-data.json";

describe("API - Produits", { tags: ["@regression", "@api"] }, () => {
  // ---------------------------------------------------------------
  // QAP-91 · API01 — Liste de tous les produits        · Positif · Haute · smoke
  // QAP-93 · API03 — Liste de toutes les marques       · Positif · Moyenne
  // Contrôle de la structure de chaque élément (un "mini schéma")
  // ---------------------------------------------------------------
  data.lists.forEach((row) => {
    it(`[${row.jira}] ${row.case}`, { tags: row.smoke ? "@smoke" : [] }, () => {
      cy.api("GET", row.url).then(({ status, body }) => {
        expect(status, "code HTTP").to.eq(200);
        expect(body.responseCode, "responseCode").to.eq(200);
        expect(body[row.listKey], row.listKey).to.be.an("array").and.not.be.empty;
        body[row.listKey].forEach((item) => {
          expect(item).to.include.keys(...row.itemKeys);
        });
      });
    });
  });

  // ---------------------------------------------------------------
  // Méthodes non autorisées — api-data.json → "notAllowed"
  //   QAP-92 · API02 — POST sur la liste des produits   · Négatif · Moyenne
  //   QAP-94 · API04 — PUT sur la liste des marques     · Négatif · Moyenne
  //   QAP-97 · API09 — DELETE sur verifyLogin           · Négatif · Moyenne
  // ---------------------------------------------------------------
  data.notAllowed.forEach((row) => {
    it(`[${row.jira}] ${row.case} - méthode refusée`, () => {
      cy.api(row.method, row.url).then(({ body }) => {
        expect(body.responseCode, "responseCode").to.eq(405);
        expect(body.message).to.eq(data.messages.notSupported);
      });
    });
  });

  // ---------------------------------------------------------------
  // QAP-95 · API05 — Recherche d'un produit (un test par terme) · Positif · Haute
  // ---------------------------------------------------------------
  data.search.valid.forEach((row) => {
    it(`[${row.jira}] ${row.case}`, () => {
      cy.api("POST", "/api/searchProduct", { search_product: row.term }).then(({ body }) => {
        expect(body.responseCode, "responseCode").to.eq(200);
        expect(body.products, "produits trouvés").to.be.an("array").and.not.be.empty;
      });
    });
  });

  // ---------------------------------------------------------------
  // QAP-105 · API05-N1 — Recherche d'un terme inexistant · Négatif · Basse
  // Attendu : pas d'erreur, liste vide
  // ---------------------------------------------------------------
  data.search.invalid.forEach((row) => {
    it(`[${row.jira}] ${row.case}`, () => {
      cy.api("POST", "/api/searchProduct", { search_product: row.term }).then(({ body }) => {
        expect(body.responseCode, "responseCode").to.eq(200);
        expect(body.products, "produits trouvés").to.have.length(row.expectedCount);
      });
    });
  });

  // ---------------------------------------------------------------
  // QAP-100 · API06 — Recherche sans le paramètre search_product · Négatif · Moyenne
  // ---------------------------------------------------------------
  it(`[${data.search.missingParam.jira}] ${data.search.missingParam.case}`, () => {
    const row = data.search.missingParam;
    cy.api("POST", "/api/searchProduct").then(({ body }) => {
      expect(body.responseCode, "responseCode").to.eq(row.responseCode);
      expect(body.message).to.contain(row.message);
    });
  });
});
