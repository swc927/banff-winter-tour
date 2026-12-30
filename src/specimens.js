// Each row follows a real midrib or skin patch. Coordinates in fractions
// of the upright photograph: base x/y, tip x/y and half-width vector x/y.
// Four groups of six share one set of material uniforms across the valleys.
export const specimens=[
  ['kale',.435,.536,.554,.39,.061,.108],
  ['savoy',.437,.63,.48,.30,.073,.015],
  ['red',.46,.68,.43,.909,.245,.012],
  ['lettuce',.42,.911,.515,.15,.19,.01],
  ['chard',.437,.813,.454,.648,.065,.002],
  ['basil',.38,.499,.49,.806,.046,-.06],

  ['leek',.848,.556,.60,.203,.041,-.018],
  ['beetleaf',.821,.25,.80,.57,.069,.00],
  ['carrottop',.35,.685,.185,.525,.044,-.028],
  ['vine',.87,.971,.76,.722,.126,-.012],
  ['sunleaf',.517,.692,.632,.609,.021,.031],
  ['tomleaf',.405,.65,.305,.857,.046,.01],

  ['tomato',.59,.37,.59,.24,.11,0],
  ['plum',.15,.49,.78,.53,0,.218],
  ['pepper',.51,.82,.51,.412,.27,0],
  ['gold',.26,.40,.54,.40,0,.17],
  ['beet',.477,.764,.444,.615,.096,0],
  ['capleaf',.575,.46,.59,.769,.058,0],

  ['sunflower',.5,1,.5,0,.5,0],
  ['grain',.465,.682,.442,.382,.014,.001],
  ['lavender',.40,.70,.37,.14,.235,0],
  ['squash',.62,.629,.605,.502,.064,0],
  ['carrot',.672,.672,.679,.345,.029,0],
  ['apple',.50,.78,.50,.41,.14,0]
]

export const foliage={
  beet:'beetleaf',carrot:'carrottop',squash:'vine',sunflower:'sunleaf',
  tomato:'tomleaf',plum:'tomleaf',pepper:'capleaf',gold:'capleaf'
}
export const photoURL=key=>globalThis.__atlas?.['crop-'+key+'.webp']
