package com.osm.fieldapp.ui

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.osm.fieldapp.data.LoginBody
import com.osm.fieldapp.data.TokenStore
import com.osm.fieldapp.network.ApiClient
import com.osm.fieldapp.network.ApiService
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch

class MainViewModel(app: Application) : AndroidViewModel(app) {
    private val store = TokenStore(app.applicationContext)
    private val _token = MutableStateFlow<String?>(null)
    val token: StateFlow<String?> = _token.asStateFlow()

    val api: ApiService
        get() = ApiClient.create { _token.value }

    init {
        viewModelScope.launch {
            store.token.collect { _token.value = it }
        }
    }

    fun login(email: String, password: String, onResult: (String?) -> Unit) {
        viewModelScope.launch {
            try {
                val noAuth = ApiClient.create { null }
                val res = noAuth.login(LoginBody(email.trim(), password))
                if (!res.isSuccessful) {
                    onResult("Login failed")
                    return@launch
                }
                val body = res.body() ?: run {
                    onResult("Invalid response")
                    return@launch
                }
                store.save(body.token)
                onResult(null)
            } catch (e: Exception) {
                onResult(e.message ?: "Network error")
            }
        }
    }

    fun logout() {
        viewModelScope.launch { store.clear() }
    }
}
