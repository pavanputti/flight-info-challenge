type Translation = readonly [english: string, spanish: string];
type Guide = { city: Translation; stops: readonly Translation[] };

export const destinations = {
  NYC: {
    city: ['New York City', 'Nueva York'],
    stops: [
      [
        'Take the ferry to Liberty Island for a close look at the Statue of Liberty.',
        'Toma el ferry a Liberty Island para ver de cerca la Estatua de la Libertad.',
      ],
      [
        'Walk through Times Square after sunset to see the lights of Broadway.',
        'Pasea por Times Square al anochecer para ver las luces de Broadway.',
      ],
    ],
  },
  PAR: {
    city: ['Paris', 'París'],
    stops: [
      [
        'Start at the Trocadéro gardens for a view of the Eiffel Tower across the Seine.',
        'Empieza en los jardines del Trocadero para ver la Torre Eiffel al otro lado del Sena.',
      ],
      [
        'Explore the narrow streets of Montmartre on your way to Sacré-Cœur.',
        'Recorre las callejuelas de Montmartre de camino al Sacré-Cœur.',
      ],
    ],
  },
  TYO: {
    city: ['Tokyo', 'Tokio'],
    stops: [
      [
        'Walk under the giant red lantern at Kaminarimon on your way to Sensō-ji temple.',
        'Pasa bajo el gran farol rojo de Kaminarimon de camino al templo Sensō-ji.',
      ],
      [
        'Watch the crowds cross in every direction at Shibuya Crossing.',
        'Observa cómo la multitud cruza en todas las direcciones en el cruce de Shibuya.',
      ],
    ],
  },
  ROM: {
    city: ['Rome', 'Roma'],
    stops: [
      [
        'Walk from the Colosseum toward the ruins of the Roman Forum.',
        'Camina desde el Coliseo hasta las ruinas del Foro Romano.',
      ],
      [
        'Stop for gelato in the lanes around the Trevi Fountain.',
        'Prueba un helado en las calles que rodean la Fontana di Trevi.',
      ],
    ],
  },
  MEX: {
    city: ['Mexico City', 'Ciudad de México'],
    stops: [
      [
        'Look for the murals inside the Palace of Fine Arts.',
        'Busca los murales en el interior del Palacio de Bellas Artes.',
      ],
      [
        'Spend an afternoon exploring the markets and plazas of Coyoacán.',
        'Dedica una tarde a explorar los mercados y plazas de Coyoacán.',
      ],
    ],
  },
  LON: {
    city: ['London', 'Londres'],
    stops: [
      [
        'Cross Westminster Bridge for a riverside view of Big Ben.',
        'Cruza el puente de Westminster para ver el Big Ben desde el río.',
      ],
      [
        'Follow the Thames along the South Bank to Shakespeare’s Globe.',
        'Sigue el Támesis por la orilla sur hasta el teatro Shakespeare’s Globe.',
      ],
    ],
  },
  BCN: {
    city: ['Barcelona', 'Barcelona'],
    stops: [
      [
        'Look up at the tree-like columns inside the Sagrada Família.',
        'Admira las columnas en forma de árbol de la Sagrada Família.',
      ],
      [
        'Find the mosaic salamander on the steps of Park Güell.',
        'Busca la salamandra de mosaico en la escalinata del Park Güell.',
      ],
    ],
  },
  SYD: {
    city: ['Sydney', 'Sídney'],
    stops: [
      [
        'Walk around Circular Quay for views of the Opera House and Harbour Bridge.',
        'Pasea por Circular Quay para ver la Ópera y el puente de la bahía.',
      ],
      [
        'Follow the coastal path from Bondi Beach to the coves of Tamarama.',
        'Sigue el sendero costero desde Bondi Beach hasta las calas de Tamarama.',
      ],
    ],
  },
  LIS: {
    city: ['Lisbon', 'Lisboa'],
    stops: [
      [
        'Wander through Alfama and look for painted tiles along the way.',
        'Pasea por Alfama y fíjate en los azulejos de las fachadas.',
      ],
      [
        'Try a warm custard tart near the Jerónimos Monastery in Belém.',
        'Prueba un pastel de nata caliente cerca del monasterio de los Jerónimos en Belém.',
      ],
    ],
  },
  SFO: {
    city: ['San Francisco', 'San Francisco'],
    stops: [
      [
        'See the Golden Gate Bridge from the waterfront at Crissy Field.',
        'Contempla el puente Golden Gate desde la costa de Crissy Field.',
      ],
      [
        'Look for the sea lions on the floating docks at Pier 39.',
        'Busca los leones marinos en los muelles flotantes del Pier 39.',
      ],
    ],
  },
} as const satisfies Record<string, Guide>;

// The flight payload has no destination. Rotate examples once per visit.
const guides: Guide[] = Object.values(destinations);
let index = 0;
export function nextGuide(): Guide {
  const key = 'cala.nextGuide';
  try {
    const saved = Number(sessionStorage.getItem(key));
    if (Number.isInteger(saved) && guides[saved]) index = saved;
  } catch {}
  const guide = guides[index];
  index = (index + 1) % guides.length;
  try {
    sessionStorage.setItem(key, String(index));
  } catch {}
  return guide;
}
