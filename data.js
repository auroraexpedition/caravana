// Dados do destino. Alturas mínimas e lista conferidas em 05/12/2026 (tarifs.org).
// Marcas sensoriais: rascunho, ainda sem revisão clínica.
export const TAGS={escuro:'Escuro',barulho:'Barulho alto',queda:'Queda ou velocidade',gira:'Gira',molha:'Pode molhar',susto:'Pode assustar'};

// id, nome, parque, área, tipo, altura mínima (cm), marcas sensoriais, observação
const RAW=[
['railroad','Disneyland Railroad','dp','Main Street, U.S.A.','Trem que contorna o parque',0,[],''],
['bigthunder','Big Thunder Mountain','dp','Frontierland','Montanha-russa de trem de mina',102,['queda','barulho','escuro'],''],
['phantom','Phantom Manor','dp','Frontierland','Casa mal-assombrada',0,['escuro','susto'],''],
['riverboat','Thunder Mesa Riverboat Landing','dp','Frontierland','Passeio de barco a vapor',0,[],''],
['shooting','Rustler Roundup Shootin\' Gallery','dp','Frontierland','Galeria de tiro ao alvo',0,['barulho'],''],
['frontierplay','Frontierland Playground','dp','Frontierland','Parquinho',0,[],''],
['indiana','Indiana Jones and the Temple of Peril','dp','Adventureland','Montanha-russa radical',140,['queda','barulho'],''],
['pirates','Pirates of the Caribbean','dp','Adventureland','Passeio de barco no escuro',0,['escuro','queda','molha'],''],
['robinson','La Cabane des Robinson','dp','Adventureland','Casa na árvore, a pé',0,[],''],
['advisle','Adventure Isle','dp','Adventureland','Ilha para explorar a pé',0,['escuro'],''],
['piratesbeach','Pirates\' Beach','dp','Adventureland','Parquinho',0,[],''],
['aladdin','Le Passage Enchanté d\'Aladdin','dp','Adventureland','Passagem com cenas, a pé',0,[],''],
['galleon','The Pirate Galleon','dp','Adventureland','Navio para brincar',0,[],''],
['peterpan','Peter Pan\'s Flight','dp','Fantasyland','Voo suave no escuro',0,['escuro'],''],
['smallworld','It\'s a small world','dp','Fantasyland','Passeio de barco calmo',0,[],''],
['dumbo','Dumbo the Flying Elephant','dp','Fantasyland','Giratório infantil',0,['gira'],''],
['carrousel','Le Carrousel de Lancelot','dp','Fantasyland','Carrossel',0,['gira'],''],
['teacups','Mad Hatter\'s Tea Cups','dp','Fantasyland','Xícaras giratórias',0,['gira'],''],
['blancheneige','Blanche-Neige et les Sept Nains','dp','Fantasyland','Passeio no escuro',0,['escuro','susto'],''],
['pinocchio','Les Voyages de Pinocchio','dp','Fantasyland','Passeio no escuro',0,['escuro'],''],
['casey','Casey Jr., le Petit Train du Cirque','dp','Fantasyland','Trenzinho infantil',0,[],''],
['contes','Le Pays des Contes de Fées','dp','Fantasyland','Passeio infantil',0,[],''],
['alice','Alice\'s Curious Labyrinth','dp','Fantasyland','Labirinto a pé',0,[],''],
['dragon','La Tanière du Dragon','dp','Fantasyland','Caverna do dragão, a pé',0,['escuro','susto'],''],
['castle','Sleeping Beauty Castle','dp','Fantasyland','Castelo para visitar a pé',0,[],''],
['princess','Princess Pavilion','dp','Fantasyland','Encontro com princesas',0,[],''],
['meetmickey','Meet Mickey','dp','Fantasyland','Encontro com o Mickey',0,[],''],
['hyperspace','Star Wars Hyperspace Mountain','dp','Discoveryland','Montanha-russa radical no escuro',120,['queda','barulho','escuro'],''],
['startours','Star Tours: The Adventures Continue','dp','Discoveryland','Simulador de voo',102,['barulho','queda'],''],
['buzz','Buzz Lightyear Laser Blast','dp','Discoveryland','Passeio interativo com tiro a laser',0,['escuro','barulho'],''],
['autopia','Autopia','dp','Discoveryland','Carrinhos em pista',81,[],'Para dirigir sozinho, 1,32 m.'],
['orbitron','Orbitron','dp','Discoveryland','Giratório infantil',0,['gira'],''],
['philhar','Mickey and his PhilharMagic Orchestra','dp','Discoveryland','Cinema com efeitos de água',0,['escuro','barulho','molha'],''],
['nautilus','Les Mystères du Nautilus','dp','Discoveryland','Submarino para visitar a pé',0,['escuro'],''],
['starport','Starport','dp','Discoveryland','Encontro com personagem de Star Wars',0,[],''],
['tower','The Twilight Zone Tower of Terror','daw','World Premiere Plaza','Elevador em queda livre',102,['queda','escuro','susto'],''],
['crush','Crush\'s Coaster','daw','Worlds of Pixar','Montanha-russa giratória',107,['queda','gira','escuro'],''],
['ratatouille','Ratatouille: L\'Aventure Totalement Toquée de Rémy','daw','Worlds of Pixar','Passeio no escuro com efeitos de água',0,['escuro','molha'],''],
['rcracer','RC Racer','daw','Worlds of Pixar','Pista em meia-lua, radical',120,['queda'],''],
['slinky','Slinky Dog Zigzag Spin','daw','Worlds of Pixar','Trenzinho infantil em círculo',0,['gira'],''],
['parachute','Toy Soldiers Parachute Drop','daw','Worlds of Pixar','Paraquedas com queda',81,['queda'],''],
['roadtrip','Cars ROAD TRIP','daw','Worlds of Pixar','Passeio em família com efeitos de água',0,['molha'],''],
['cars4','Cars Quatre Roues Rallye','daw','Worlds of Pixar','Carrinhos giratórios',0,['gira'],''],
['flightforce','Avengers Assemble: Flight Force','daw','Marvel Avengers Campus','Montanha-russa radical',120,['queda','barulho','escuro'],''],
['spiderman','Spider-Man W.E.B. Adventure','daw','Marvel Avengers Campus','Passeio interativo em família',0,['barulho'],''],
['raiponce','Raiponce Tangled Spin','daw','Adventure Way','Giratório em família',0,['gira'],''],
['frozen','Frozen Ever After','daw','World of Frozen','Passeio de barco com queda no final',0,['escuro','queda','molha'],'']
];

// Fechamentos por data (calendários não oficiais, consultados em 05/12/2026). to:null = sem data de reabertura.
const CLOSURES=[
  {id:'galleon',from:'2025-01-03',to:null,text:'Fechada, sem data de reabertura.'},
  {id:'crush',from:'2026-09-07',to:null,text:'Fechada desde 07/09/2026, com reabertura prevista para o verão europeu de 2027.'},
  {id:'indiana',from:'2027-01-04',to:null,text:'Em reforma a partir de 04/01/2027, sem data de reabertura.'},
  {id:'dragon',from:'2027-01-04',to:null,text:'Em reforma a partir de 04/01/2027.'},
  {id:'riverboat',from:'2027-01-04',to:'2027-01-22',text:'Fechada de 04/01 a 22/01/2027.'},
  {id:'carrousel',from:'2027-01-12',to:'2027-01-14',text:'Fechada de 12/01 a 14/01/2027.'},
  {id:'hyperspace',from:'2027-01-25',to:'2027-01-26',text:'Fechada em 25 e 26/01/2027.'}
];

export const DESTS={
  paris:{
    name:'Disneyland Paris',
    parks:{dp:'Disneyland Park',daw:'Disney Adventure World'},
    lands:{dp:['Main Street, U.S.A.','Frontierland','Adventureland','Fantasyland','Discoveryland'],
           daw:['World Premiere Plaza','Worlds of Pixar','Marvel Avengers Campus','Adventure Way','World of Frozen']},
    off:'Descanso ou passeio em Paris',
    checked:'05/12/2026',
    attractions:RAW.map(r=>({id:r[0],name:r[1],park:r[2],land:r[3],type:r[4],min:r[5],tags:r[6],note:r[7]})),
    closures:CLOSURES
  }
};
