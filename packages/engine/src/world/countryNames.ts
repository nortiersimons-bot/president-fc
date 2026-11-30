/**
 * Réservoirs de noms par pays de ligue (phase 3C). Prénoms et noms parmi les plus courants de chaque
 * pays ; les joueurs restent fictifs. Les poids des nationalités étrangères sont des estimations du jeu.
 */
import { NAME_POOLS, type NamePool } from './names.ts';

type Pools = readonly { weight: number; pool: NamePool }[];

const pool = (weight: number, nationality: string, first: string, last: string) =>
  ({ weight, pool: { nationality, first: first.split(','), last: last.split(',') } });

const FRANCE = pool(60, 'France',
  'Lucas,Enzo,Mathis,Clément,Kylian,Yanis,Baptiste,Jordan,Kevin,Samuel,Hugo,Théo,Maxime,Louis,Nathan,Raphaël,Tom,Axel,Romain,Quentin',
  'Martin,Bernard,Moreau,Girard,Roux,Faure,Mercier,Blanc,Garnier,Chevalier,Petit,Durand,Leroy,Lefebvre,Fournier,Lambert,Bonnet,Fontaine,Rousseau,Vincent');
const MAGHREB = pool(12, 'Maghreb',
  'Yassine,Mehdi,Karim,Sofiane,Rayan,Amine,Bilal,Nabil,Ilyes,Walid',
  'Benali,Bensaïd,Haddad,Mansouri,Bouzid,Cherif,Amrani,Belkacem,Saïdi,Zerrouki');
const WEST_AFRICA = NAME_POOLS.find((p) => p.pool.nationality === 'Afrique de l’Ouest')!.pool;
const CENTRAL_AFRICA = NAME_POOLS.find((p) => p.pool.nationality === 'Afrique centrale')!.pool;
const BRAZIL = pool(6, 'Brésil',
  'Lucas,Gabriel,Matheus,Rafael,Thiago,Vinícius,Felipe,Bruno,Igor,Caio',
  'Silva,Santos,Oliveira,Souza,Pereira,Costa,Rodrigues,Almeida,Nascimento,Lima');
const ARGENTINA = pool(80, 'Argentine',
  'Santiago,Mateo,Tomás,Facundo,Lautaro,Nicolás,Agustín,Franco,Gonzalo,Joaquín,Matías,Ezequiel,Lucas,Valentín,Thiago,Ignacio,Bautista,Julián,Emiliano,Leandro',
  'González,Rodríguez,Gómez,Fernández,López,Díaz,Martínez,Pérez,Romero,Sosa,Álvarez,Torres,Ruiz,Ramírez,Flores,Acosta,Benítez,Medina,Herrera,Aguirre');
const URUGUAY_PARAGUAY = pool(8, 'Uruguay et Paraguay',
  'Diego,Federico,Rodrigo,Maximiliano,Brian,Cristian,Sebastián,Óscar',
  'Cáceres,Giménez,Villalba,Ortiz,Núñez,Cabrera,Olivera,Silva');
const COLOMBIA = pool(5, 'Colombie',
  'Juan,Andrés,Jhon,Carlos,Yerson,Duván,Kevin,Wilmar',
  'Mosquera,Valencia,Murillo,Cuesta,Palacios,Rentería,Hinestroza,Zapata');
const MEXICO = pool(70, 'Mexique',
  'José,Luis,Juan,Carlos,Jesús,Diego,Alejandro,Miguel,Érick,Jorge,Fernando,Raúl,Uriel,Alexis,Edson,Ángel,César,Rodrigo,Héctor,Antonio',
  'Hernández,García,Martínez,López,González,Pérez,Rodríguez,Sánchez,Ramírez,Cruz,Flores,Gómez,Morales,Vázquez,Reyes,Jiménez,Torres,Díaz,Gutiérrez,Ruiz');
const USA = pool(3, 'États-Unis',
  'Tyler,Jordan,Brandon,Kyle,Ethan,Mason',
  'Johnson,Miller,Davis,Wilson,Anderson,Taylor');
const MOROCCO = pool(85, 'Maroc',
  'Mohamed,Youssef,Ayoub,Hamza,Achraf,Anas,Zakaria,Soufiane,Hakim,Abdelilah,Oussama,Ismail,Reda,Adil,Mehdi,Ilias,Yahya,Badr,Walid,Amine',
  'El Idrissi,Benjelloun,El Amrani,Alaoui,Bennani,Tazi,El Fassi,Chakir,Ouahbi,Bouhaddouz,Haddadi,Bennis,Berrada,Kettani,Sebti,Lahlou,Cherkaoui,Rahmouni,Ouazzani,Filali');
const JAPAN = pool(88, 'Japon',
  'Haruto,Sota,Yuto,Ren,Kaito,Takumi,Daiki,Ryota,Shota,Kenta,Yuki,Hiroki,Koki,Riku,Sho,Takuma,Kazuki,Naoki,Yusuke,Daisuke',
  'Sato,Suzuki,Takahashi,Tanaka,Watanabe,Ito,Yamamoto,Nakamura,Kobayashi,Kato,Yoshida,Yamada,Sasaki,Matsumoto,Inoue,Kimura,Hayashi,Shimizu,Mori,Ikeda');
const KOREA = pool(4, 'Corée du Sud',
  'Min-jae,Ji-sung,Hyun-woo,Seung-ho,Jae-sung,Dong-hyun',
  'Kim,Lee,Park,Choi,Jung,Kang');
const NEW_ZEALAND = pool(65, 'Nouvelle-Zélande',
  'Liam,Oliver,Jack,Noah,James,Lucas,Hunter,Mason,Finn,Cameron,Callum,Logan,Ryan,Ben,Sam,Tyler,Josh,Matthew,Kieran,Tane',
  'Smith,Wilson,Williams,Brown,Taylor,Jones,Thompson,Walker,Anderson,White,Harris,Martin,King,Clark,Ngata,Tamihana,Parata,Wiremu,Rangi,Te Paa');
const PACIFIC = pool(15, 'Pacifique (Fidji, Samoa, Tonga)',
  'Sione,Tevita,Ratu,Josefa,Viliami,Iosefa',
  'Tuilagi,Fifita,Naidu,Vunipola,Leota,Raduva');
const BRITAIN = pool(20, 'Royaume-Uni',
  'Harry,George,Charlie,Alfie,Jamie,Connor',
  'Evans,Roberts,Hughes,Wright,Hall,Green');

const POOLS: Record<string, Pools> = {
  FRA: [FRANCE, MAGHREB, { weight: 10, pool: WEST_AFRICA }, { weight: 6, pool: CENTRAL_AFRICA }, BRAZIL, pool(6, 'Europe', 'Luka,Marko,Jonas,Emil,Daniel,Pedro', 'Petrović,Hansen,Novak,Kovač,Ferreira,Andersen')],
  ARG: [ARGENTINA, URUGUAY_PARAGUAY, COLOMBIA, { weight: 7, pool: { nationality: 'Brésil', first: BRAZIL.pool.first, last: BRAZIL.pool.last } }],
  MEX: [MEXICO, { ...ARGENTINA, weight: 10 }, { ...COLOMBIA, weight: 8 }, { ...URUGUAY_PARAGUAY, weight: 7 }, USA],
  MAR: [MOROCCO, { weight: 10, pool: WEST_AFRICA }, { weight: 5, pool: CENTRAL_AFRICA }],
  JPN: [JAPAN, { ...BRAZIL, weight: 8 }, KOREA],
  NZL: [NEW_ZEALAND, BRITAIN, PACIFIC],
};

/** Réservoirs de noms du pays de la ligue (Belgique par défaut). */
export function namePoolsFor(country: string | undefined): Pools {
  return (country && POOLS[country]) || NAME_POOLS;
}
