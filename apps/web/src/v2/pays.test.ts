import assert from 'node:assert/strict';
import { test } from 'node:test';
import { reglerPays, traduire } from './pays.ts';

const CAS: [string, string][] = [
  ['L’échevin des sports vient voir le match.', 'L’adjoint aux sports vient voir le match.'],
  ['Échevine des sports', 'Adjointe aux sports'],
  ['Même le bourgmestre est venu voir.', 'Même le maire est venu voir.'],
  ['Challenger Pro League', 'Ligue 2'], ['On monte en Pro League.', 'On monte en Ligue 1.'],
  ['Division 1', 'Ligue 3'], ['Division 2', 'National 1'], ['Division 3', 'National 2'],
  ['Provinciale 1', 'Régional 1'], ['Provinciale 4', 'District 1'],
  ['Atteindre la D3 nationale', 'Atteindre le National 2'], ['Un village en P4, puis à la P1', 'Un village en District 1, puis au Régional 1'],
  ['de la P4 à la Pro League', 'du District 1 à la Ligue 1'],
  ['La fédération provinciale et le comité provincial', 'La fédération régionale et le comité régional'],
  ['J’ai joué en provinciale.', 'J’ai joué en régional.'], ['le meilleur club de la province', 'le meilleur club de la ligue'],
  ['Élections communales du 3 mai', 'Élections municipales du 3 mai'], ['à la maison communale', 'à la mairie'], ['l’école communale', 'l’école communale'],
  ['Champion de Belgique', 'Champion de France'], ['Coupe de Belgique', 'Coupe de France'], ['Frontalier (Belgique)', 'Frontalier (Belgique)'],
  ['La pyramide belge', 'La pyramide française'], ['Figure du football belge', 'Figure du football français'],
  ['Demander un subside', 'Demander une subvention'], ['Subside accordé : 500 €', 'Subvention accordée : 500 €'], ['moins de subsides', 'moins de subventions'],
  ['la commune paie la moitié', 'la commune paie la moitié'], ['District 1 Escaut A', 'District 1 Escaut A'],
];
test('en France, les mots du football français', () => { reglerPays('FR'); for (const [a, b] of CAS) assert.equal(traduire(a), b); reglerPays(undefined); });
test('en Belgique, rien ne change', () => { for (const [a] of CAS) assert.equal(traduire(a), a); });
