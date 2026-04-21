package com.osm.fieldapp.data

data class LoginBody(val email: String, val password: String)

data class LoginResponse(val user: UserJson, val token: String)

data class UserJson(
    val id: String,
    val email: String,
    val name: String,
    val role: String,
)

data class SitesResponse(val sites: List<SiteJson> = emptyList())

data class SiteJson(val id: String, val name: String)

data class TasksResponse(val tasks: List<TaskJson> = emptyList())

data class TaskJson(
    val id: String,
    val siteId: String,
    val title: String,
    val status: String,
)

data class TaskCreateResponse(val task: TaskJson)

data class TaskCreateBody(
    val siteId: String,
    val title: String,
    val assignedToUserId: String? = null,
)

data class AttendanceSessionsResponse(val sessions: List<AttendanceSessionJson> = emptyList())

data class AttendanceSessionJson(
    val id: String,
    val siteId: String,
    val checkInAt: String,
    val checkOutAt: String?,
    val status: String,
)

data class CheckInBody(val siteId: String)

data class GenericError(val error: String? = null)

data class MeResponse(val user: UserJson)

data class SingleSessionResponse(val session: AttendanceSessionJson)
