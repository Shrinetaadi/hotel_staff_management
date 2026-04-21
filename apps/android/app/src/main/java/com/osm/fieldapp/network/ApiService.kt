package com.osm.fieldapp.network

import com.osm.fieldapp.data.AttendanceSessionsResponse
import com.osm.fieldapp.data.CheckInBody
import com.osm.fieldapp.data.LoginBody
import com.osm.fieldapp.data.LoginResponse
import com.osm.fieldapp.data.MeResponse
import com.osm.fieldapp.data.SingleSessionResponse
import com.osm.fieldapp.data.SitesResponse
import com.osm.fieldapp.data.TaskCreateBody
import com.osm.fieldapp.data.TaskCreateResponse
import com.osm.fieldapp.data.TasksResponse
import okhttp3.MultipartBody
import okhttp3.RequestBody
import okhttp3.ResponseBody
import retrofit2.Response
import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.Multipart
import retrofit2.http.PATCH
import retrofit2.http.POST
import retrofit2.http.Part
import retrofit2.http.Path
import retrofit2.http.Query

interface ApiService {
    @POST("api/auth/login")
    suspend fun login(@Body body: LoginBody): Response<LoginResponse>

    @GET("api/auth/me")
    suspend fun me(): Response<MeResponse>

    @GET("api/sites")
    suspend fun sites(): Response<SitesResponse>

    @GET("api/tasks")
    suspend fun tasks(@Query("siteId") siteId: String? = null): Response<TasksResponse>

    @POST("api/tasks")
    suspend fun createTask(@Body body: TaskCreateBody): Response<TaskCreateResponse>

    @GET("api/attendance")
    suspend fun attendance(@Query("siteId") siteId: String? = null): Response<AttendanceSessionsResponse>

    @POST("api/attendance")
    suspend fun checkIn(@Body body: CheckInBody): Response<SingleSessionResponse>

    @PATCH("api/attendance/{id}")
    suspend fun checkOut(@Path("id") id: String): Response<SingleSessionResponse>

    @Multipart
    @POST("api/attachments")
    suspend fun uploadAttachment(
        @Part file: MultipartBody.Part,
        @Part("metadata") metadata: RequestBody,
    ): Response<ResponseBody>
}
