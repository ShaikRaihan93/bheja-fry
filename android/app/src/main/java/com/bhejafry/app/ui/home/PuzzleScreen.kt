package com.bhejafry.app.ui.home

import android.content.Intent
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ArrowBack
import androidx.compose.material3.Button
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.bhejafry.app.container
import com.bhejafry.app.data.ApiException
import com.bhejafry.app.data.PuzzleView
import com.bhejafry.app.ui.components.ErrorState
import com.bhejafry.app.ui.components.LoadingState
import com.bhejafry.app.ui.components.OnResume
import com.bhejafry.app.ui.theme.Bheja

/** Today's shared puzzle: your rank, a share button and the top 10. Online only. */
@Composable
fun PuzzleScreen(onBack: () -> Unit, onPlay: (String) -> Unit) {
    val c = LocalContext.current.container
    val ctx = LocalContext.current
    var p by remember { mutableStateOf<PuzzleView?>(null) }
    var error by remember { mutableStateOf<String?>(null) }
    var reload by remember { mutableStateOf(0) }

    // reload on every return (e.g. after playing the puzzle)
    OnResume { reload++ }
    androidx.compose.runtime.LaunchedEffect(reload) {
        error = null
        c.repository.puzzle().onSuccess { p = it }.onFailure {
            error = if ((it as? ApiException)?.isNetwork == true) "The daily puzzle needs a connection to the Bheja Fry server."
            else it.message ?: "Couldn't load today's puzzle."
        }
    }

    Column(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background)) {
        Row(Modifier.fillMaxWidth().padding(horizontal = 8.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = onBack) { Icon(Icons.Rounded.ArrowBack, contentDescription = "Back") }
            Text("Daily puzzle", style = MaterialTheme.typography.titleLarge, modifier = Modifier.weight(1f))
        }
        val v = p
        when {
            error != null && v == null -> ErrorState(error!!, onRetry = { reload++ })
            v == null -> LoadingState(text = "Setting today's puzzle...")
            else -> Column(
                Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 20.dp, vertical = 8.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp),
            ) {
                Text("🧩 Puzzle #${v.number}: ${v.game.name}", style = MaterialTheme.typography.headlineSmall)
                Text(
                    "Level ${v.level}. Everyone in Bheja Fry gets the same puzzle today, and your first try is ranked. A new one arrives at midnight.",
                    style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
                Surface(shape = MaterialTheme.shapes.large, color = Bheja.colors.mathSoft, modifier = Modifier.fillMaxWidth()) {
                    Column(Modifier.padding(16.dp)) {
                        val r = v.result
                        if (r != null) {
                            Text("Your result", style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            Row(verticalAlignment = Alignment.Bottom) {
                                Text("Rank ${r.rank}", style = MaterialTheme.typography.displaySmall, fontWeight = FontWeight.ExtraBold)
                                Text("  of ${r.players}", style = MaterialTheme.typography.titleMedium, color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    modifier = Modifier.padding(bottom = 6.dp))
                            }
                            Text(
                                "%,d pts · %d%% accuracy · %s".format(r.score, Math.round(r.accuracy * 100), if (r.players > 1) "beat ${r.beat}% of players" else "first on the board"),
                                style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                        } else {
                            Text("You haven't played yet", style = MaterialTheme.typography.titleMedium)
                            Text(v.game.description, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                        Spacer(Modifier.height(12.dp))
                        Row {
                            Button(onClick = { onPlay(v.game.id) }) { Text(if (r != null) "Practise again" else "Play puzzle") }
                            if (r != null) {
                                Spacer(Modifier.width(10.dp))
                                OutlinedButton(onClick = {
                                    val text = "Bheja Fry Daily Puzzle #${v.number} 🧩 ${v.game.name}: %,d pts, rank ${r.rank} of ${r.players}".format(r.score)
                                    val send = Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text)
                                    ctx.startActivity(Intent.createChooser(send, "Share your puzzle result"))
                                }) { Text("Share") }
                            }
                        }
                    }
                }
                Text("Today's top 10", style = MaterialTheme.typography.titleLarge)
                if (v.top.isEmpty()) {
                    Text("No scores yet. Be the first on the board!", color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
                v.top.forEach { t ->
                    Surface(
                        shape = MaterialTheme.shapes.medium, color = MaterialTheme.colorScheme.surface, modifier = Modifier.fillMaxWidth(),
                        border = if (t.you) BorderStroke(2.dp, MaterialTheme.colorScheme.primary) else null,
                    ) {
                        Row(Modifier.padding(horizontal = 14.dp, vertical = 12.dp), verticalAlignment = Alignment.CenterVertically) {
                            Text("${t.rank}", modifier = Modifier.width(30.dp), fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            Text(if (t.you) "${t.name} (you)" else t.name, modifier = Modifier.weight(1f), fontWeight = FontWeight.SemiBold,
                                maxLines = 1, overflow = TextOverflow.Ellipsis)
                            Text("%,d".format(t.score), fontWeight = FontWeight.ExtraBold)
                        }
                    }
                }
                Spacer(Modifier.height(16.dp))
            }
        }
    }
}
