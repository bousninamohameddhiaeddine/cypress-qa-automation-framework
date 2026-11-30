// =====================================================================
// Module : API — cycle de vie d'un compte
// Story Jira : QAP-69 — Rédiger et automatiser les cas de test d'API
// Epic Jira  : QAP-90 — Référentiel des cas de test API
// Données    : api-data.json → "account" + register-data.json → "newUser"
//
// Chaque test utilise un compte JETABLE (courriel unique, newTestUser()).
// Le compte partagé n'est jamais touché. Le afterEach supprime le compte jetable
// même si le test échoue (aucun compte ne reste sur le site).
// =====================================================================
import data from "../../fixtures/api-data.json";
import { newTestUser, toApiAccount } from "../../support/testUser";

const acc = data.account;
let u; // compte jetable du test en cours

// Vérifie le code (dans le corps) et le message d'une réponse
const expectResponse = (body, expected) => {
  expect(body.responseCode, "responseCode").to.eq(expected.responseCode);
  expect(body.message).to.contain(expected.message);
};

const createAccount = (user) => cy.api("POST", "/api/createAccount", toApiAccount(user));
const verifyLogin = (email, password) => cy.api("POST", "/api/verifyLogin", { email, password });
const getDetail = (email) =>
  cy.api("GET", `/api/getUserDetailByEmail?email=${encodeURIComponent(email)}`);
const deleteAccount = (email, password) =>
  cy.api("DELETE", "/api/deleteAccount", { email, password });

describe("API - Compte", { tags: ["@regression", "@api"] }, () => {
  beforeEach(() => {
    u = newTestUser();
  });

  // Nettoyage : supprime le compte jetable s'il existe encore (réponse ignorée)
  afterEach(() => {
    deleteAccount(u.email, u.password);
  });

  // ---------------------------------------------------------------
  // Cycle de vie complet, comme un vrai scénario :
  //   QAP-101 API11 Créer → QAP-99 API07 Vérifier la connexion → QAP-104 API14 Lire
  //   → QAP-103 API13 Modifier → API14 Relire (la modification est-elle prise ?)
  //   → QAP-102 API12 Supprimer → QAP-98 API10 Vérifier la connexion (404)
  // ---------------------------------------------------------------
  it(`${acc.lifecycle.jira.map((k) => `[${k}]`).join(" ")} ${acc.lifecycle.case}`, () => {
    const change = acc.lifecycle.update;

    cy.log("**API11 — Créer le compte**");
    createAccount(u).then(({ body }) => expectResponse(body, acc.created));

    cy.log("**API07 — Vérifier la connexion**");
    verifyLogin(u.email, u.password).then(({ body }) =>
      expectResponse(body, data.verifyLogin.valid)
    );

    cy.log("**API14 — Lire le détail**");
    getDetail(u.email).then(({ body }) => {
      expect(body.responseCode, "responseCode").to.eq(200);
      // Note QA : noms de champs différents à l'envoi et en réponse (firstname → first_name)
      expect(body.user).to.include({
        email: u.email,
        name: u.name,
        first_name: u.firstName,
        last_name: u.lastName,
        [change.apiField]: u[change.field],
      });
    });

    cy.log("**API13 — Modifier le compte**");
    cy.api("PUT", "/api/updateAccount", toApiAccount({ ...u, [change.field]: change.value })).then(
      ({ body }) => expectResponse(body, acc.updated)
    );

    cy.log("**API14 — Relire : la modification est-elle prise ?**");
    getDetail(u.email).then(({ body }) => {
      expect(body.user[change.apiField], `${change.apiField} après modification`).to.eq(
        change.value
      );
    });

    cy.log("**API12 — Supprimer le compte**");
    deleteAccount(u.email, u.password).then(({ body }) => expectResponse(body, acc.deleted));

    cy.log("**API10 — Le compte n'existe plus**");
    verifyLogin(u.email, u.password).then(({ body }) =>
      expectResponse(body, { responseCode: 404, message: "User not found!" })
    );
  });

  // ---------------------------------------------------------------
  // QAP-106 · API11-N1 — Créer un compte avec un courriel déjà utilisé · Négatif · Haute
  // ---------------------------------------------------------------
  it(`[${acc.duplicate.jira}] ${acc.duplicate.case}`, () => {
    createAccount(u).then(({ body }) => expectResponse(body, acc.created));
    createAccount(u).then(({ body }) => expectResponse(body, acc.duplicate));
  });

  // ---------------------------------------------------------------
  // QAP-107 · API11-N2 — Créer un compte sans le paramètre email · Négatif · Moyenne
  // ---------------------------------------------------------------
  it(`[${acc.missingEmail.jira}] ${acc.missingEmail.case}`, () => {
    const { email, ...withoutEmail } = toApiAccount(u);
    cy.api("POST", "/api/createAccount", withoutEmail).then(({ body }) =>
      expectResponse(body, acc.missingEmail)
    );
  });

  // ---------------------------------------------------------------
  // QAP-108 · API12-N1 — Supprimer un compte avec un mauvais mot de passe · Négatif · Haute
  // Note QA : l'API répond "Account not found!" alors que le compte existe (message trompeur)
  // ---------------------------------------------------------------
  it(`[${acc.wrongPassword.jira}] ${acc.wrongPassword.case}`, () => {
    createAccount(u).then(({ body }) => expectResponse(body, acc.created));

    deleteAccount(u.email, acc.wrongPassword.password).then(({ body }) =>
      expectResponse(body, acc.wrongPassword)
    );

    // Le compte doit toujours exister
    verifyLogin(u.email, u.password).then(({ body }) =>
      expectResponse(body, data.verifyLogin.valid)
    );
  });

  // ---------------------------------------------------------------
  // QAP-109 · API14-N1 — Détail d'un compte inexistant · Négatif · Basse
  // ---------------------------------------------------------------
  it(`[${acc.unknownDetail.jira}] ${acc.unknownDetail.case}`, () => {
    getDetail(acc.unknownDetail.email).then(({ body }) =>
      expectResponse(body, acc.unknownDetail)
    );
  });
});
