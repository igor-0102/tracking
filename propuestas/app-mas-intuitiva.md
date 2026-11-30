# Propuesta para hacer Tracking más intuitiva

Revisión de las pantallas actuales en `main`. Las propuestas van de mayor a menor impacto para entender qué hacer y encontrar los controles. El esfuerzo es orientativo: pequeño (texto o ajuste local), medio (cambios coordinados de interfaz), grande (nuevo flujo o interacción).

## 1. Explicar TMB, GET y el ajuste de calorías donde aparecen

- **Dónde:** Dieta, tarjeta superior con TMB/GET; Ajustes → Perfil, resultados de TMB/GET; Ajustes → Objetivo de la dieta, campo «Ajuste sobre el GET».
- **Qué puede confundir:** TMB y GET son siglas, y no queda claro qué mide cada cifra ni qué cambia al ajustar el porcentaje.
- **Cambio:** añadir un botón pequeño «i» junto a «TMB», «GET» y «Ajuste sobre el GET». Al tocarlo, mostrar una explicación breve: «TMB: energía que tu cuerpo necesita en reposo»; «GET: gasto diario estimado según tu actividad»; «El porcentaje se suma o resta al GET para calcular tu objetivo de calorías».
- **Esfuerzo:** pequeño.

## 2. Plegar los bloques de Ajustes

- **Dónde:** Ajustes: Perfil, Objetivo de la dieta, Peso, Entrenamiento, Apariencia, Copias de seguridad y Datos.
- **Qué puede confundir:** la pantalla reúne muchas opciones y obliga a recorrer todos los bloques para encontrar una concreta.
- **Cambio:** convertir cada título en un encabezado desplegable. Mostrar inicialmente Perfil y Objetivo de la dieta abiertos; dejar los demás cerrados y conservar el estado de cada bloque al volver a Ajustes. Añadir una flecha que indique si cada bloque está abierto o cerrado.
- **Esfuerzo:** medio.

## 3. Guiar el primer uso desde Inicio

- **Dónde:** Inicio cuando todavía no hay registros.
- **Qué puede confundir:** las acciones para añadir peso y empezar un entreno están claras, pero el resto de la pantalla queda vacío y no indica qué aparecerá después.
- **Cambio:** bajo los botones, mostrar una tarjeta breve: «Aquí verás tu progreso de peso, tus últimos entrenos y el resumen de tu dieta». Si ya hay datos, sustituirla automáticamente por los resúmenes actuales.
- **Esfuerzo:** pequeño.

## 4. Aclarar las acciones de Entreno cuando no hay rutinas

- **Dónde:** Entreno → Rutinas, estado vacío.
- **Qué puede confundir:** «Empezar entreno vacío» y «Crear rutina» son acciones distintas, pero el estado vacío no explica que la primera sirve para entrenar ahora y la segunda para preparar una sesión reutilizable.
- **Cambio:** usar «Entrenar ahora sin rutina» y añadir debajo de «Crear rutina»: «Guarda una sesión para volver a usarla». Mantener «Importar CSV de Hevy» como alternativa secundaria.
- **Esfuerzo:** pequeño.

## 5. Hacer más visible cómo abrir una rutina

- **Dónde:** Entreno → Rutinas y página de una rutina.
- **Qué puede confundir:** tocar la tarjeta abre el detalle, mientras que el botón «Empezar» inicia el entrenamiento directamente.
- **Cambio:** añadir una acción explícita «Ver rutina» en la tarjeta, junto a «Empezar». En el detalle, mantener «Empezar rutina» como acción principal y dejar «Editar» en el menú.
- **Esfuerzo:** pequeño.

## 6. Dar contexto a las pestañas de Peso

- **Dónde:** Peso → Resumen, Medias, Historial y Medidas.
- **Qué puede confundir:** «Medias» no dice de qué y «Medidas» puede confundirse con unidades o promedios.
- **Cambio:** renombrar «Medias» a «Promedios» y «Medidas» a «Medidas corporales». En la vista vacía de cada sección, indicar qué dato se guarda y ofrecer la acción correspondiente, por ejemplo «Añade tu primera medida corporal».
- **Esfuerzo:** pequeño.

## 7. Aclarar la selección del tipo de día en Dieta

- **Dónde:** Dieta, debajo de TMB/GET y objetivo.
- **Qué puede confundir:** «Auto · entreno/descanso» comunica el resultado actual, pero no explica que puede cambiarse manualmente.
- **Cambio:** añadir una etiqueta «Tipo de día» encima del selector y usar «Automático · hoy: entreno» o «Automático · hoy: descanso» para el primer botón. Mantener «Entreno» y «Descanso» para la selección manual.
- **Esfuerzo:** pequeño.

## 8. Hacer más clara la primera acción del entreno en curso

- **Dónde:** pantalla del entreno en curso cuando aún no se han añadido ejercicios.
- **Qué puede confundir:** el mensaje «Añade tu primer ejercicio» aparece separado del botón de acción.
- **Cambio:** sustituir el mensaje y el botón por una sola llamada principal «＋ Añadir primer ejercicio». Una vez añadido, conservar «＋ Añadir ejercicio» para los siguientes.
- **Esfuerzo:** pequeño.

## 9. Etiquetar los controles del editor de rutinas

- **Dónde:** editor de rutinas, botones ↑, ↓ y ✕ de cada ejercicio.
- **Qué puede confundir:** los iconos de flecha y borrar no tienen texto y su significado depende de conocer el patrón.
- **Cambio:** añadir etiquetas accesibles «Subir ejercicio», «Bajar ejercicio» y «Quitar ejercicio»; mostrar una ayuda breve al mantener pulsado o junto al primer ejercicio: «Ordena los ejercicios con ↑ y ↓».
- **Esfuerzo:** pequeño.

## 10. Dar una salida clara al editor de dieta vacío

- **Dónde:** editor de una opción de comida cuando todavía no tiene ingredientes.
- **Qué puede confundir:** «Añade los ingredientes de esta opción» no indica cuál de los dos botones de añadir conviene usar.
- **Cambio:** cambiar el texto a «Añade alimentos o un plato preparado para calcular las calorías y los nutrientes de esta opción». Mantener «＋ Añadir ingrediente» y «Añadir plato preparado» como botones separados.
- **Esfuerzo:** pequeño.

## 11. Explicar qué indican las series durante el entreno

- **Dónde:** entreno en curso, encabezado de la tabla de series.
- **Qué puede confundir:** «Anterior», «KG» y «REPS» son compactos, pero «Anterior» no dice que son los valores de la sesión previa.
- **Cambio:** cambiar «Anterior» por «Última vez» y, si el ancho lo permite, «KG» por «Peso (kg)». Mantener una sola línea en móvil.
- **Esfuerzo:** pequeño.

## 12. Explicar la tarjeta de gasto real estimado

- **Dónde:** Dieta, tarjeta «Tu gasto real estimado».
- **Qué puede confundir:** el usuario ve una cifra distinta del GET de la fórmula sin saber por qué depende de los días marcados como cumplidos y de los pesajes.
- **Cambio:** añadir un botón «i» junto al título con el texto: «Se estima comparando las calorías que marcas como cumplidas con los cambios de peso. Hace falta un historial suficiente; es una estimación, no una medición directa».
- **Esfuerzo:** pequeño.
