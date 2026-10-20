# plan-cambios-04.md

## Objetivo
Implementar mejoras de usabilidad y visualización en el módulo de Gastos del sistema de gestión de stock, según los requerimientos del cliente.

## Tareas a ejecutar

### 1. Reemplazo automático de separador decimal
*   **Ubicación:** Formulario de ingreso de gastos (campo de monto).
*   **Acción:** Interceptar la entrada del teclado. Cuando el usuario presione el punto (`.`), el sistema debe insertar automáticamente una coma (`,`) en el `input` para facilitar la escritura de centavos con el teclado numérico.

### 2. Unificación del campo "Número de Boleta"
*   **Ubicación:** Formulario de ingreso de gastos.
*   **Acción:** Reemplazar los inputs múltiples o enmascarados actuales por un único campo de texto libre. Permitir al usuario escribir el número de boleta completo manualmente, incluyendo el guion (ej. `0001-12345678`), sin formato automático ni desfases.

### 3. Ajuste de altura en tablas de gastos
*   **Ubicación:** Vista de registros de gastos.
*   **Acción:** Modificar los estilos CSS (`height`, `max-height` o `flex-grow`) del contenedor de la tabla para que expanda su tamaño hacia abajo, aprovechando el espacio vertical disponible en la pantalla y evitando que la lista se corte prematuramente.

### 4. Modificación del rango de visualización (Mensual)
*   **Ubicación:** Vista principal del módulo de Gastos.
*   **Acción:** Cambiar la lógica de consulta y renderizado por defecto. A diferencia del dashboard (vista diaria), esta vista debe cargar y mostrar por defecto todos los gastos correspondientes al **mes completo**, en lugar de un solo día.