package com.osm.fieldapp

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.runtime.getValue
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.osm.fieldapp.ui.FieldAppTheme
import com.osm.fieldapp.ui.LoginScreen
import com.osm.fieldapp.ui.MainShell
import com.osm.fieldapp.ui.MainViewModel

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            FieldAppTheme {
                val vm: MainViewModel = viewModel()
                val token by vm.token.collectAsStateWithLifecycle()
                if (token != null) {
                    MainShell(vm = vm)
                } else {
                    LoginScreen(vm = vm)
                }
            }
        }
    }
}
