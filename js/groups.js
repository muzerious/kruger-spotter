// Browsing sub-groups inside a category (same families as the Android app's SpeciesGroups.kt).
const CARNIVORES = ['Felidae', 'Canidae', 'Hyaenidae', 'Herpestidae', 'Viverridae', 'Mustelidae'];
const G = (id, label, cat, families, o = {}) => ({ id, label, cat, families: new Set(families), exclude: new Set(o.exclude || []), include: new Set(o.include || []), tag: o.tag || null });

export const GROUPS = [
  G('predators', 'Predators', 'mammals', CARNIVORES),
  G('cats', 'Cats', 'mammals', ['Felidae']),
  G('dogs-hyaenas', 'Dogs & hyaenas', 'mammals', ['Canidae', 'Hyaenidae']),
  G('small-carnivores', 'Mongooses & civets', 'mammals', ['Herpestidae', 'Viverridae', 'Mustelidae']),
  G('antelope', 'Antelope', 'mammals', ['Bovidae'], { exclude: ['cape-buffalo'] }),
  G('big-herbivores', 'Big herbivores', 'mammals', ['Elephantidae', 'Giraffidae', 'Rhinocerotidae', 'Hippopotamidae', 'Equidae', 'Suidae'], { include: ['cape-buffalo'] }),
  G('primates', 'Primates', 'mammals', ['Cercopithecidae', 'Galagidae']),
  G('bats', 'Bats', 'mammals', ['Vespertilionidae', 'Rhinolophidae', 'Nycteridae', 'Molossidae', 'Emballonuridae', 'Rhinonycteridae', 'Hipposideridae', 'Pteropodidae']),
  G('raptors', 'Raptors', 'birds', ['Accipitridae', 'Falconidae', 'Sagittariidae', 'Pandionidae']),
  G('owls', 'Owls', 'birds', ['Strigidae', 'Tytonidae']),
  G('waterbirds', 'Water birds', 'birds', ['Anatidae', 'Ardeidae', 'Ciconiidae', 'Threskiornithidae', 'Rallidae', 'Charadriidae', 'Scolopacidae', 'Jacanidae', 'Recurvirostridae', 'Pelecanidae', 'Phalacrocoracidae', 'Phoenicopteridae', 'Laridae', 'Scopidae', 'Anhingidae', 'Podicipedidae', 'Gruidae', 'Glareolidae', 'Burhinidae', 'Rostratulidae']),
  G('colourful', 'Kingfishers, bee-eaters & rollers', 'birds', ['Alcedinidae', 'Meropidae', 'Coraciidae']),
  G('hornbills', 'Hornbills', 'birds', ['Bucerotidae', 'Phoeniculidae']),
  G('snakes', 'Snakes', 'reptiles', ['Colubridae', 'Lamprophiidae', 'Psammophiidae', 'Elapidae', 'Atractaspididae', 'Leptotyphlopidae', 'Typhlopidae', 'Viperidae', 'Prosymnidae', 'Pseudaspididae', 'Pythonidae']),
  G('lizards', 'Lizards & geckos', 'reptiles', ['Scincidae', 'Gekkonidae', 'Lacertidae', 'Cordylidae', 'Gerrhosauridae', 'Agamidae', 'Varanidae', 'Chamaeleonidae']),
  G('shells', 'Tortoises & terrapins', 'reptiles', ['Testudinidae', 'Pelomedusidae']),
  G('trees', 'Trees', 'plants', [], { tag: 'plant:tree' }),
  G('flowers', 'Flowers', 'plants', [], { tag: 'plant:flower' }),
  G('grasses', 'Grasses & reeds', 'plants', [], { tag: 'plant:grass' }),
  G('butterflies', 'Butterflies & moths', 'insects', ['Nymphalidae', 'Pieridae', 'Erebidae', 'Sphingidae', 'Lycaenidae', 'Papilionidae']),
  G('dragonflies', 'Dragonflies', 'insects', ['Libellulidae', 'Gomphidae', 'Coenagrionidae', 'Aeshnidae']),
];
export const OTHER = 'other';
export const groupsFor = (cat) => GROUPS.filter((g) => g.cat === cat);
const matches = (g, s) => g.include.has(s.id) || (g.tag && (s.tags || []).includes(g.tag)) || (g.families.has(s.family) && !g.exclude.has(s.id));
export function inGroup(s, groupId) {
  const gs = groupsFor(s.categoryId);
  if (groupId === OTHER) return !gs.some((g) => matches(g, s));
  const g = gs.find((x) => x.id === groupId);
  return !!g && matches(g, s);
}
