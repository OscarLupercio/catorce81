// =====================================================================
//  datos.js — CONTENIDO DEL NEGOCIO (nombre, WhatsApp, horario y menú)
//  Lo genera el panel de administración (admin/) cada vez que se publica.
//  Última publicación: 30/11/2026, 16:54:24
// =====================================================================

const NEGOCIO = {
  "tipo": "Cafetería",
  "nombre": "Catorce 81",
  "eslogan": "Sabores caseros · Hecho con cariño",
  "whatsapp": [
    {
      "numero": "523313644688",
      "texto": "33 1364 4688"
    },
    {
      "numero": "523314390643",
      "texto": "33 1439 0643"
    }
  ],
  "direccion": "Ramón Alcorta 1481, Col. Echeverría, Guadalajara, Jal.",
  "horario": {
    "texto": "Lunes a viernes",
    "dias": [
      1,
      2,
      3,
      4,
      5
    ],
    "abre": "07:00",
    "cierra": "19:00"
  },
  "formasDePago": [
    "Efectivo",
    "Transferencia",
    "Tarjeta"
  ],
  "destacados": [
    {
      "icono": "☕",
      "texto": "Hacemos café nuevo cada 4 horas, y no lo recalentamos"
    },
    {
      "icono": "♻️",
      "texto": "Ahorra $5 si traes tu taza o termo"
    },
    {
      "icono": "🥗",
      "texto": "Ingredientes frescos, preparados al momento"
    }
  ]
};

const MENU = [
  {
    "categoria": "Café",
    "platillos": [
      {
        "id": "cafe-casa",
        "nombre": "La mezcla de la casa",
        "descripcion": "Mezcla de grano regular y toque de expreso veracruzano, aromático y con cuerpo. Es un americano «cargado».",
        "precio": 27,
        "imagen": "img/cafe-vaso.jpg",
        "disponible": true,
        "opciones": [
          {
            "nombre": "Tamaño",
            "tipo": "una",
            "requerido": true,
            "valores": [
              {
                "nombre": "280 ml con vaso",
                "precio": 27
              },
              {
                "nombre": "280 ml en tu taza o termo",
                "precio": 22,
                "nota": "ahorras $5"
              },
              {
                "nombre": "500 ml en tu envase",
                "precio": 43
              },
              {
                "nombre": "750 ml en tu envase",
                "precio": 67
              }
            ]
          },
          {
            "nombre": "¿Cómo lo quieres?",
            "tipo": "una",
            "requerido": true,
            "ayuda": "Para aligerarlo le agregamos agua al tiempo o tibia (el agua caliente «quema» el café).",
            "valores": [
              {
                "nombre": "Cargado, como es"
              },
              {
                "nombre": "Aligerado con agua al tiempo"
              },
              {
                "nombre": "Aligerado con agua tibia"
              }
            ]
          }
        ],
        "ejemploNota": "Ej. bien caliente, con azúcar aparte"
      },
      {
        "id": "cafe-olla",
        "nombre": "De olla · Café mexicano",
        "descripcion": "Lo hacemos al momento: mezcla de «té» de canela, azúcar regular y café del día.",
        "precio": 27,
        "imagen": "img/cafe-taza.jpg",
        "disponible": true,
        "opciones": [
          {
            "nombre": "Tamaño",
            "tipo": "una",
            "requerido": true,
            "valores": [
              {
                "nombre": "280 ml con vaso",
                "precio": 27
              },
              {
                "nombre": "280 ml en tu taza o termo",
                "precio": 22,
                "nota": "ahorras $5"
              },
              {
                "nombre": "500 ml en tu envase",
                "precio": 43
              },
              {
                "nombre": "750 ml en tu envase",
                "precio": 67
              }
            ]
          }
        ],
        "ejemploNota": "Ej. poquita azúcar, bien caliente"
      }
    ]
  },
  {
    "categoria": "Baguettes",
    "platillos": [
      {
        "id": "baguette",
        "nombre": "Baguette Catorce 81",
        "descripcion": "Pan baguette de 25 cm. Untamos mayonesa en las tapas y lo calentamos a la plancha. Contamos con variedad de aderezos.",
        "precio": 75,
        "imagen": "img/baguette.jpg",
        "disponible": true,
        "etiqueta": "Precio de inauguración",
        "opciones": [
          {
            "nombre": "Tipo de pan",
            "tipo": "una",
            "requerido": true,
            "valores": [
              {
                "nombre": "Estándar ajonjolí"
              },
              {
                "nombre": "Gourmet ajonjolí",
                "disponible": false
              },
              {
                "nombre": "Ajo",
                "disponible": false
              },
              {
                "nombre": "Hierbas",
                "disponible": false
              },
              {
                "nombre": "Queso",
                "disponible": false
              }
            ]
          },
          {
            "nombre": "Ingrediente principal",
            "tipo": "una",
            "requerido": true,
            "valores": [
              {
                "nombre": "Queso panela"
              },
              {
                "nombre": "Lomo"
              },
              {
                "nombre": "Jamón"
              }
            ]
          },
          {
            "nombre": "Verduras",
            "tipo": "varias",
            "valores": [
              {
                "nombre": "Lechuga romana"
              },
              {
                "nombre": "Lechuga orejona"
              },
              {
                "nombre": "Espinaca"
              },
              {
                "nombre": "Zanahoria rayada"
              },
              {
                "nombre": "Jitomate"
              },
              {
                "nombre": "Cebolla"
              },
              {
                "nombre": "Germinado de alfalfa"
              }
            ]
          },
          {
            "nombre": "Aderezos",
            "tipo": "una",
            "requerido": true,
            "valores": [
              {
                "nombre": "Mostaza con miel"
              },
              {
                "nombre": "Ranch"
              },
              {
                "nombre": "Mil islas"
              },
              {
                "nombre": "Salsa italiana"
              },
              {
                "nombre": "Aceite de oliva"
              }
            ]
          }
        ],
        "ejemploNota": "Ej. aderezo chipotle, sin cebolla"
      }
    ]
  },
  {
    "categoria": "Comida",
    "platillos": [
      {
        "id": "hamburguesa",
        "nombre": "Hamburguesa",
        "descripcion": "100% de res, con papas a la francesa.",
        "precio": 75,
        "imagen": "img/hamburguesa.jpg",
        "disponible": true,
        "ejemploNota": "Ej. sin cebolla, papas sin sal"
      },
      {
        "id": "lonche-pierna",
        "nombre": "Lonche de pierna",
        "descripcion": "Preparado al momento.",
        "precio": 60,
        "imagen": "img/lonche.jpg",
        "disponible": true,
        "ejemploNota": "Ej. sin cebolla, salsa aparte"
      },
      {
        "id": "enmoladas",
        "nombre": "Enmoladas de pollo",
        "descripcion": "3 piezas bañadas en mole con ajonjolí.",
        "precio": 75,
        "imagen": "img/enmoladas.jpg",
        "disponible": true,
        "ejemploNota": "Ej. sin ajonjolí, con crema"
      },
      {
        "id": "flautas",
        "nombre": "Flautas de carne",
        "descripcion": "3 piezas doraditas con lechuga.",
        "precio": 65,
        "imagen": "img/flautas.jpg",
        "disponible": true,
        "ejemploNota": "Ej. crema y salsa aparte"
      },
      {
        "id": "sandwich",
        "nombre": "Sándwich de jamón",
        "descripcion": "Con pan multigrano.",
        "precio": 45,
        "imagen": "img/sandwich.jpg",
        "disponible": true,
        "ejemploNota": "Ej. sin jitomate, pan tostado"
      },
      {
        "id": "ensalada",
        "nombre": "Ensalada básica",
        "descripcion": "Lechuga, espinaca, zanahoria, jitomate y germinado. Variedad de aderezos.",
        "precio": 67,
        "imagen": "img/ensalada.jpg",
        "disponible": true,
        "opciones": [
          {
            "nombre": "Elige una proteína",
            "tipo": "una",
            "requerido": true,
            "valores": [
              {
                "nombre": "Panela"
              },
              {
                "nombre": "Lomo"
              },
              {
                "nombre": "Pollo"
              }
            ]
          }
        ],
        "ejemploNota": "Ej. aderezo aparte, sin zanahoria"
      }
    ]
  },
  {
    "categoria": "Postres",
    "platillos": [
      {
        "id": "jericalla",
        "nombre": "Jericalla",
        "descripcion": "El postre tapatío de siempre.",
        "precio": 25,
        "imagen": "img/jericalla.jpg",
        "disponible": true,
        "opciones": [
          {
            "nombre": "Tamaño",
            "tipo": "una",
            "requerido": true,
            "valores": [
              {
                "nombre": "Grande",
                "precio": 25
              },
              {
                "nombre": "Chica",
                "precio": 20
              }
            ]
          }
        ],
        "ejemploNota": "Ej. con cucharita para llevar"
      }
    ]
  },
  {
    "categoria": "Pregunta por disponibilidad",
    "nota": "No son parte del menú fijo, pero si hay ingredientes con gusto te los preparamos. Agrégalos a tu pedido y te confirmamos por WhatsApp si hay y su precio.",
    "platillos": [
      {
        "id": "chilaquiles",
        "nombre": "Chilaquiles",
        "descripcion": "Dinos cómo te gustan y te confirmamos si los podemos preparar.",
        "consultar": true,
        "imagen": "🌶️",
        "disponible": true,
        "ejemploNota": "Ej. rojos, con pollo y crema"
      },
      {
        "id": "huevos",
        "nombre": "Huevos al gusto",
        "descripcion": "Dinos cómo los quieres y te confirmamos si los podemos preparar.",
        "consultar": true,
        "imagen": "🍳",
        "disponible": true,
        "ejemploNota": "Ej. revueltos con jamón"
      }
    ]
  }
];
