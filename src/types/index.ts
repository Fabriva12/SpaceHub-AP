/** Usuario autenticado extraído del token JWT — se inyecta en req.user */
export interface AuthUser {
  userId: number
  email: string
  role: string
}

/** Cuerpo del request para crear un nuevo espacio de coworking */
export interface CreateSpaceBody {
  name: string
  type: string       // Tipo de espacio: "office", "meeting_room", "desk", etc.
  capacity: number   // Cantidad máxima de personas
  pricePerHour: number
  isActive?: boolean // Opcional — si no se provee, se asume true
}

/** Cuerpo del request para crear una nueva reserva/booking */
export interface CreateBookingBody {
  spaceId: string     // ID del espacio a reservar
  startTime: string   // Fecha/hora de inicio (ISO string)
  endTime: string     // Fecha/hora de fin (ISO string)
}

/** Cuerpo del request para actualizar la membresía de un usuario */
export interface UpdateMembershipBody {
  plan: string  // Nombre del plan: "basic", "premium", "enterprise", etc.
}
