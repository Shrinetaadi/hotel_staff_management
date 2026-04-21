package com.osm.fieldapp.ui

import android.Manifest
import android.content.pm.PackageManager
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExposedDropdownMenu
import androidx.compose.material3.ExposedDropdownMenuBox
import androidx.compose.material3.ExposedDropdownMenuDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import com.google.android.gms.location.LocationServices
import com.google.android.gms.location.Priority
import com.osm.fieldapp.data.CheckInBody
import com.osm.fieldapp.data.SiteJson
import com.osm.fieldapp.data.TaskCreateBody
import com.osm.fieldapp.data.TaskJson
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.MultipartBody
import okhttp3.RequestBody.Companion.asRequestBody
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.time.Instant

@Composable
fun LoginScreen(vm: MainViewModel) {
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var err by remember { mutableStateOf<String?>(null) }
    var loading by remember { mutableStateOf(false) }
    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(24.dp),
        verticalArrangement = Arrangement.Center,
    ) {
        Text("On-site Field", style = MaterialTheme.typography.headlineMedium)
        Spacer(Modifier.height(8.dp))
        Text("Company email sign-in", style = MaterialTheme.typography.bodyMedium)
        Spacer(Modifier.height(24.dp))
        OutlinedTextField(
            value = email,
            onValueChange = { email = it },
            label = { Text("Email") },
            modifier = Modifier.fillMaxWidth(),
            singleLine = true,
        )
        Spacer(Modifier.height(12.dp))
        OutlinedTextField(
            value = password,
            onValueChange = { password = it },
            label = { Text("Password") },
            modifier = Modifier.fillMaxWidth(),
            singleLine = true,
        )
        err?.let {
            Spacer(Modifier.height(8.dp))
            Text(it, color = MaterialTheme.colorScheme.error)
        }
        Spacer(Modifier.height(20.dp))
        Button(
            onClick = {
                loading = true
                err = null
                vm.login(email, password) { e ->
                    loading = false
                    err = e
                }
            },
            enabled = !loading,
            modifier = Modifier.fillMaxWidth(),
        ) {
            if (loading) {
                CircularProgressIndicator(
                    modifier = Modifier.height(22.dp),
                    strokeWidth = 2.dp,
                )
            } else {
                Text("Sign in")
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MainShell(vm: MainViewModel) {
    var tab by remember { mutableIntStateOf(0) }
    val titles = listOf("Tasks", "Time", "Upload")
    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text(titles[tab]) },
                actions = {
                    Button(onClick = { vm.logout() }) { Text("Log out") }
                },
            )
        },
        bottomBar = {
            NavigationBar {
                titles.forEachIndexed { i, t ->
                    NavigationBarItem(
                        selected = tab == i,
                        onClick = { tab = i },
                        icon = { Text((i + 1).toString()) },
                        label = { Text(t) },
                    )
                }
            }
        },
    ) { inner ->
        Column(Modifier.padding(inner)) {
            when (tab) {
                0 -> TasksTab(vm)
                1 -> TimeTab(vm)
                else -> UploadTab(vm)
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun TasksTab(vm: MainViewModel) {
    val scope = rememberCoroutineScope()
    var sites by remember { mutableStateOf<List<SiteJson>>(emptyList()) }
    var siteId by remember { mutableStateOf<String?>(null) }
    var tasks by remember { mutableStateOf<List<TaskJson>>(emptyList()) }
    var title by remember { mutableStateOf("") }
    var err by remember { mutableStateOf<String?>(null) }
    var expanded by remember { mutableStateOf(false) }
    var userId by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(Unit) {
        val m = vm.api.me()
        if (m.isSuccessful) userId = m.body()?.user?.id
        val r = vm.api.sites()
        if (r.isSuccessful) {
            sites = r.body()?.sites.orEmpty()
            if (sites.size == 1) siteId = sites[0].id
        }
    }

    LaunchedEffect(siteId) {
        val r = vm.api.tasks(siteId)
        if (r.isSuccessful) tasks = r.body()?.tasks.orEmpty()
    }

    Column(Modifier.padding(16.dp)) {
        ExposedDropdownMenuBox(
            expanded = expanded,
            onExpandedChange = { expanded = it },
        ) {
            OutlinedTextField(
                value = sites.find { it.id == siteId }?.name ?: "Select site",
                onValueChange = {},
                readOnly = true,
                label = { Text("Site") },
                trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(expanded) },
                modifier = Modifier
                    .fillMaxWidth()
                    .menuAnchor(),
            )
            ExposedDropdownMenu(
                expanded = expanded,
                onDismissRequest = { expanded = false },
            ) {
                sites.forEach { s ->
                    DropdownMenuItem(
                        text = { Text(s.name) },
                        onClick = {
                            siteId = s.id
                            expanded = false
                        },
                    )
                }
            }
        }
        Spacer(Modifier.height(12.dp))
        OutlinedTextField(
            value = title,
            onValueChange = { title = it },
            label = { Text("New task title") },
            modifier = Modifier.fillMaxWidth(),
        )
        err?.let {
            Spacer(Modifier.height(8.dp))
            Text(it, color = MaterialTheme.colorScheme.error)
        }
        Spacer(Modifier.height(8.dp))
        Button(
            onClick = {
                val sid = siteId ?: return@Button
                val uid = userId ?: return@Button
                if (title.isBlank()) return@Button
                scope.launch {
                    val res = vm.api.createTask(
                        TaskCreateBody(
                            siteId = sid,
                            title = title.trim(),
                            assignedToUserId = uid,
                        ),
                    )
                    if (res.isSuccessful) {
                        title = ""
                        val tr = vm.api.tasks(siteId)
                        if (tr.isSuccessful) tasks = tr.body()?.tasks.orEmpty()
                    } else {
                        err = "Could not create task"
                    }
                }
            },
            enabled = siteId != null && userId != null && title.isNotBlank(),
            modifier = Modifier.fillMaxWidth(),
        ) { Text("Create task (assign to me)") }
        Spacer(Modifier.height(16.dp))
        LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            items(tasks, key = { it.id }) { t ->
                Text("${t.title} — ${t.status}", style = MaterialTheme.typography.bodyLarge)
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun TimeTab(vm: MainViewModel) {
    val scope = rememberCoroutineScope()
    var sites by remember { mutableStateOf<List<SiteJson>>(emptyList()) }
    var siteId by remember { mutableStateOf<String?>(null) }
    var sessions by remember {
        mutableStateOf<List<com.osm.fieldapp.data.AttendanceSessionJson>>(emptyList())
    }
    var err by remember { mutableStateOf<String?>(null) }
    var expanded by remember { mutableStateOf(false) }

    LaunchedEffect(Unit) {
        val r = vm.api.sites()
        if (r.isSuccessful) {
            sites = r.body()?.sites.orEmpty()
            if (sites.size == 1) siteId = sites[0].id
        }
        val a = vm.api.attendance(null)
        if (a.isSuccessful) sessions = a.body()?.sessions.orEmpty()
    }

    val open = sessions.find { it.status == "open" }

    Column(Modifier.padding(16.dp)) {
        ExposedDropdownMenuBox(expanded = expanded, onExpandedChange = { expanded = it }) {
            OutlinedTextField(
                value = sites.find { it.id == siteId }?.name ?: "Select site",
                onValueChange = {},
                readOnly = true,
                label = { Text("Site") },
                trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(expanded) },
                modifier = Modifier
                    .fillMaxWidth()
                    .menuAnchor(),
            )
            ExposedDropdownMenu(
                expanded = expanded,
                onDismissRequest = { expanded = false },
            ) {
                sites.forEach { s ->
                    DropdownMenuItem(
                        text = { Text(s.name) },
                        onClick = {
                            siteId = s.id
                            expanded = false
                        },
                    )
                }
            }
        }
        err?.let {
            Spacer(Modifier.height(8.dp))
            Text(it, color = MaterialTheme.colorScheme.error)
        }
        Spacer(Modifier.height(12.dp))
        Button(
            onClick = {
                val sid = siteId ?: return@Button
                scope.launch {
                    val res = vm.api.checkIn(CheckInBody(sid))
                    if (!res.isSuccessful) err = "Check-in failed"
                    else {
                        err = null
                        val a = vm.api.attendance(null)
                        if (a.isSuccessful) sessions = a.body()?.sessions.orEmpty()
                    }
                }
            },
            enabled = siteId != null && open == null,
            modifier = Modifier.fillMaxWidth(),
        ) { Text("Check in") }
        Spacer(Modifier.height(8.dp))
        Button(
            onClick = {
                val o = open ?: return@Button
                scope.launch {
                    val res = vm.api.checkOut(o.id)
                    if (!res.isSuccessful) err = "Check-out failed"
                    else {
                        err = null
                        val a = vm.api.attendance(null)
                        if (a.isSuccessful) sessions = a.body()?.sessions.orEmpty()
                    }
                }
            },
            enabled = open != null,
            modifier = Modifier.fillMaxWidth(),
        ) { Text("Check out") }
        Spacer(Modifier.height(16.dp))
        Text("Recent sessions", style = MaterialTheme.typography.titleMedium)
        Spacer(Modifier.height(8.dp))
        LazyColumn(verticalArrangement = Arrangement.spacedBy(6.dp)) {
            items(sessions.take(20), key = { it.id }) { s ->
                val siteName = sites.find { it.id == s.siteId }?.name ?: s.siteId
                Text(
                    "$siteName — ${s.status} — in: ${s.checkInAt}",
                    style = MaterialTheme.typography.bodySmall,
                )
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun UploadTab(vm: MainViewModel) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var sites by remember { mutableStateOf<List<SiteJson>>(emptyList()) }
    var siteId by remember { mutableStateOf<String?>(null) }
    var err by remember { mutableStateOf<String?>(null) }
    var ok by remember { mutableStateOf<String?>(null) }
    var expanded by remember { mutableStateOf(false) }
    var busy by remember { mutableStateOf(false) }
    var pendingUri by remember { mutableStateOf<Uri?>(null) }

    val permLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions(),
    ) { /* handled on upload */ }

    val pickLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.GetContent(),
    ) { pendingUri = it }

    LaunchedEffect(Unit) {
        val r = vm.api.sites()
        if (r.isSuccessful) {
            sites = r.body()?.sites.orEmpty()
            if (sites.size == 1) siteId = sites[0].id
        }
    }

    Column(Modifier.padding(16.dp)) {
        ExposedDropdownMenuBox(expanded = expanded, onExpandedChange = { expanded = it }) {
            OutlinedTextField(
                value = sites.find { it.id == siteId }?.name ?: "Select site",
                onValueChange = {},
                readOnly = true,
                label = { Text("Site") },
                trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(expanded) },
                modifier = Modifier
                    .fillMaxWidth()
                    .menuAnchor(),
            )
            ExposedDropdownMenu(
                expanded = expanded,
                onDismissRequest = { expanded = false },
            ) {
                sites.forEach { s ->
                    DropdownMenuItem(
                        text = { Text(s.name) },
                        onClick = {
                            siteId = s.id
                            expanded = false
                        },
                    )
                }
            }
        }
        Spacer(Modifier.height(12.dp))
        Button(onClick = { pickLauncher.launch("*/*") }, modifier = Modifier.fillMaxWidth()) {
            Text("Pick file")
        }
        pendingUri?.let { u ->
            Text("Selected: $u", style = MaterialTheme.typography.bodySmall)
        }
        err?.let { Text(it, color = MaterialTheme.colorScheme.error) }
        ok?.let { Text(it, color = MaterialTheme.colorScheme.primary) }
        Spacer(Modifier.height(12.dp))
        Button(
            onClick = {
                val sid = siteId ?: return@Button
                val uri = pendingUri ?: return@Button
                val need = arrayOf(
                    Manifest.permission.ACCESS_FINE_LOCATION,
                    Manifest.permission.ACCESS_COARSE_LOCATION,
                )
                val granted = need.all {
                    ContextCompat.checkSelfPermission(context, it) ==
                        PackageManager.PERMISSION_GRANTED
                }
                if (!granted) {
                    permLauncher.launch(need)
                    err = "Grant location, then tap Upload again"
                    return@Button
                }
                busy = true
                err = null
                ok = null
                scope.launch {
                    try {
                        val client = LocationServices.getFusedLocationProviderClient(context)
                        val loc = client.getCurrentLocation(
                            Priority.PRIORITY_HIGH_ACCURACY,
                            null,
                        ).await()
                        val json = JSONObject().apply {
                            put("siteId", sid)
                            put("capturedAt", Instant.now().toString())
                            if (loc != null) {
                                put("latitude", loc.latitude)
                                put("longitude", loc.longitude)
                                put("accuracyM", loc.accuracy.toDouble())
                            } else {
                                put("latitude", JSONObject.NULL)
                                put("longitude", JSONObject.NULL)
                                put("accuracyM", JSONObject.NULL)
                            }
                        }
                        val file = withContext(Dispatchers.IO) {
                            copyUriToCache(context, uri)
                        }
                        val mime =
                            context.contentResolver.getType(uri)
                                ?: "application/octet-stream"
                        val part = MultipartBody.Part.createFormData(
                            "file",
                            file.name,
                            file.asRequestBody(mime.toMediaType()),
                        )
                        val meta = json.toString()
                            .toRequestBody("application/json; charset=utf-8".toMediaType())
                        val res = vm.api.uploadAttachment(part, meta)
                        busy = false
                        if (res.isSuccessful) ok = "Uploaded"
                        else err = "Upload failed"
                    } catch (e: Exception) {
                        busy = false
                        err = e.message ?: "Error"
                    }
                }
            },
            enabled = !busy && siteId != null && pendingUri != null,
            modifier = Modifier.fillMaxWidth(),
        ) {
            if (busy) CircularProgressIndicator(
                Modifier.height(22.dp),
                strokeWidth = 2.dp,
            )
            else Text("Upload with location")
        }
    }
}

private fun copyUriToCache(context: android.content.Context, uri: Uri): File {
    val dir = File(context.cacheDir, "uploads").apply { mkdirs() }
    val out = File(dir, "up_${System.currentTimeMillis()}")
    context.contentResolver.openInputStream(uri)?.use { input ->
        FileOutputStream(out).use { output -> input.copyTo(output) }
    } ?: throw IllegalStateException("Cannot read file")
    return out
}
