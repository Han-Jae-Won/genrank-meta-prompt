package studio.app.ui

import android.content.Context
import android.content.Intent
import android.widget.Toast
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowForward
import androidx.compose.material.icons.automirrored.filled.HelpOutline
import androidx.compose.material.icons.automirrored.filled.ViewList
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.ContentCopy
import androidx.compose.material.icons.filled.ContentPaste
import androidx.compose.material.icons.filled.MoreVert
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Share
import androidx.compose.material.icons.filled.Terminal
import androidx.compose.material.icons.filled.Tune
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.AssistChip
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExposedDropdownMenuBox
import androidx.compose.material3.ExposedDropdownMenuDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.MenuAnchorType
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.ScrollableTabRow
import androidx.compose.material3.Tab
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.viewmodel.compose.viewModel
import studio.app.MainViewModel
import studio.engine.VariableSpec

private val IndigoBrand = Color(0xFF4338CA)

@Composable
fun AppRoot(vm: MainViewModel = viewModel()) {
    val colors = if (isSystemInDarkTheme()) darkColorScheme() else lightColorScheme(primary = IndigoBrand)
    MaterialTheme(colorScheme = colors) { MainScaffold(vm) }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun MainScaffold(vm: MainViewModel) {
    var tab by rememberSaveable { mutableIntStateOf(1) }
    var menuOpen by remember { mutableStateOf(false) }
    var confirmReset by remember { mutableStateOf(false) }
    val context = LocalContext.current

    Scaffold(
        topBar = {
            Column {
                TopAppBar(
                    title = { Text("통합 프롬프트 스튜디오", fontSize = 18.sp, fontWeight = FontWeight.Bold) },
                    actions = {
                        FilterChip(
                            selected = vm.session.easyMode,
                            onClick = { vm.setEasyMode(!vm.session.easyMode) },
                            label = { Text(if (vm.session.easyMode) "✨ 쉬운 모드" else "⚙️ 상세 모드", fontSize = 12.sp) },
                        )
                        IconButton(onClick = { menuOpen = true }) {
                            Icon(Icons.Default.MoreVert, "메뉴")
                        }
                        DropdownMenu(expanded = menuOpen, onDismissRequest = { menuOpen = false }) {
                            DropdownMenuItem(
                                text = { Text("🔗 현재 주제를 전 카테고리에 공유") },
                                onClick = {
                                    menuOpen = false
                                    if (vm.syncTopicAcrossAllPacks()) {
                                        toast(context, "모든 카테고리에 주제를 공유했습니다!")
                                    } else {
                                        toast(context, "먼저 주제 칸에 내용을 입력하거나 프리셋을 골라 주세요.")
                                    }
                                },
                            )
                            DropdownMenuItem(
                                text = { Text("작업 내보내기 (Web·PC 호환 .json)") },
                                onClick = {
                                    menuOpen = false
                                    shareText(context, vm.exportJson(), "통합 프롬프트 작업 파일")
                                },
                            )
                            DropdownMenuItem(
                                text = { Text("새 작업으로 초기화") },
                                onClick = {
                                    menuOpen = false
                                    confirmReset = true
                                },
                            )
                        }
                    },
                )
                // 8대 통합 카테고리 가로 선택 바
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .horizontalScroll(rememberScrollState())
                        .padding(horizontal = 12.dp, vertical = 4.dp),
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    for (pack in vm.engine.catalog.packs) {
                        FilterChip(
                            selected = pack.id == vm.activePackId,
                            onClick = { vm.selectPack(pack.id) },
                            label = { Text(pack.shortName, fontWeight = FontWeight.SemiBold) },
                        )
                    }
                }
            }
        },
        bottomBar = {
            NavigationBar {
                NavigationBarItem(
                    selected = tab == 0,
                    onClick = { tab = 0 },
                    icon = { Icon(Icons.Default.Tune, null) },
                    label = { Text("조건 설정") },
                )
                NavigationBarItem(
                    selected = tab == 1,
                    onClick = { tab = 1 },
                    icon = { Icon(Icons.Default.Terminal, null) },
                    label = { Text("프롬프트") },
                )
                NavigationBarItem(
                    selected = tab == 2,
                    onClick = { tab = 2 },
                    icon = { Icon(Icons.AutoMirrored.Filled.ViewList, null) },
                    label = { Text("분할 도우미") },
                )
                NavigationBarItem(
                    selected = tab == 3,
                    onClick = { tab = 3 },
                    icon = { Icon(Icons.AutoMirrored.Filled.HelpOutline, null) },
                    label = { Text("도움말") },
                )
            }
        },
    ) { padding ->
        val mod = Modifier.padding(padding).fillMaxSize().imePadding()
        when (tab) {
            0 -> ConditionsScreen(vm, mod, onJumpPrompt = { tab = 1 })
            1 -> PromptScreen(vm, mod)
            2 -> SplitterScreen(vm, mod)
            else -> HelpScreen(vm, mod)
        }
    }

    if (confirmReset) {
        AlertDialog(
            onDismissRequest = { confirmReset = false },
            title = { Text("새 작업 초기화") },
            text = { Text("모든 카테고리의 입력 내용을 지우고 처음부터 시작할까요?") },
            confirmButton = {
                TextButton(onClick = { vm.resetAll(); confirmReset = false }) { Text("초기화") }
            },
            dismissButton = {
                TextButton(onClick = { confirmReset = false }) { Text("취소") }
            },
        )
    }
}

// ---------------- 1. 조건 설정 탭 ----------------

@Composable
private fun ConditionsScreen(vm: MainViewModel, modifier: Modifier, onJumpPrompt: () -> Unit) {
    val context = LocalContext.current
    val meta = vm.activePackMeta

    Column(
        modifier
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Text("${meta.icon} ${meta.name}", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
        Text(meta.tagline, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)

        // 추천 프리셋 원클릭 칩
        Text("✨ 클릭 한 번 예시 프리셋", style = MaterialTheme.typography.labelLarge)
        Row(
            modifier = Modifier.horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            for (preset in meta.presets) {
                AssistChip(
                    onClick = {
                        vm.applyPreset(preset)
                        toast(context, "'${preset.label}' 적용 완료!")
                    },
                    label = { Text(preset.label) },
                )
            }
        }

        for (variable in vm.visibleVariables) {
            when (variable.type) {
                "select" -> SelectField(variable, vm.value(variable.id)) { vm.setValue(variable.id, it) }
                "number" -> NumberField(variable, vm.value(variable.id)) { vm.setValue(variable.id, it) }
                else -> OutlinedTextField(
                    value = vm.value(variable.id),
                    onValueChange = { vm.setValue(variable.id, it) },
                    label = { Text(variable.label) },
                    placeholder = { Text("한 줄만 적어도 충분합니다! (비우면 AI 자동 추천)") },
                    minLines = if (variable.multiline) 3 else 2,
                    modifier = Modifier.fillMaxWidth(),
                )
            }
        }

        if (vm.session.easyMode && vm.hiddenVariableCount > 0) {
            TextButton(onClick = { vm.setEasyMode(false) }) {
                Text("+ 세부 옵션 ${vm.hiddenVariableCount}개 더 보기 (상세 모드 전환)")
            }
        }

        Button(onClick = onJumpPrompt, modifier = Modifier.fillMaxWidth()) {
            Icon(Icons.Default.AutoAwesome, null)
            Spacer(Modifier.width(6.dp))
            Text("완성된 프롬프트 보러 가기 →")
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun SelectField(variable: VariableSpec, value: String, onChange: (String) -> Unit) {
    var expanded by remember { mutableStateOf(false) }
    val selected = variable.options.firstOrNull { it.value == value } ?: variable.options.first()
    ExposedDropdownMenuBox(expanded = expanded, onExpandedChange = { expanded = it }) {
        OutlinedTextField(
            value = selected.label,
            onValueChange = {},
            readOnly = true,
            label = { Text(variable.label) },
            trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(expanded) },
            modifier = Modifier
                .fillMaxWidth()
                .menuAnchor(MenuAnchorType.PrimaryNotEditable),
        )
        ExposedDropdownMenu(expanded = expanded, onDismissRequest = { expanded = false }) {
            for (opt in variable.options) {
                DropdownMenuItem(
                    text = { Text(opt.label) },
                    onClick = {
                        onChange(opt.value)
                        expanded = false
                    },
                )
            }
        }
    }
}

@Composable
private fun NumberField(variable: VariableSpec, value: String, onChange: (String) -> Unit) {
    val num = value.toIntOrNull()
    val lo = variable.min ?: 0
    val hi = variable.max ?: 999
    Row(verticalAlignment = Alignment.CenterVertically) {
        OutlinedTextField(
            value = value,
            onValueChange = { text -> onChange(text.filter(Char::isDigit).take(3)) },
            label = { Text(variable.label) },
            isError = num == null || num !in lo..hi,
            supportingText = { Text("$lo~$hi") },
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
            singleLine = true,
            modifier = Modifier.weight(1f),
        )
        OutlinedButton(
            onClick = { onChange(((num ?: lo) - 1).coerceIn(lo, hi).toString()) },
            modifier = Modifier.padding(start = 8.dp),
        ) { Text("−") }
        OutlinedButton(
            onClick = { onChange(((num ?: lo) + 1).coerceIn(lo, hi).toString()) },
            modifier = Modifier.padding(start = 4.dp),
        ) { Text("+") }
    }
}

// ---------------- 2. 프롬프트 조립·복사 탭 ----------------

@Composable
private fun PromptScreen(vm: MainViewModel, modifier: Modifier) {
    val clipboard = LocalClipboardManager.current
    val context = LocalContext.current
    val step = vm.currentStep
    val prompt = vm.promptResult
    val coach = vm.coach

    Column(modifier) {
        ScrollableTabRow(selectedTabIndex = vm.stepIndex.coerceIn(0, vm.activeSteps.lastIndex), edgePadding = 8.dp) {
            vm.activeSteps.forEachIndexed { i, s ->
                val shortLabel = when (i) {
                    0 -> "⚡ 원샷"
                    1 -> "🧭 올인원"
                    else -> s.title
                }
                Tab(
                    selected = i == vm.stepIndex,
                    onClick = { vm.stepIndex = i },
                    text = { Text(shortLabel) },
                )
            }
        }

        Column(
            Modifier
                .weight(1f)
                .verticalScroll(rememberScrollState())
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            // 빠른 프리셋 바 (프롬프트 탭에서도 원터치 적용 가능)
            Row(
                modifier = Modifier.horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                for (preset in vm.activePackMeta.presets) {
                    AssistChip(
                        onClick = {
                            vm.applyPreset(preset)
                            toast(context, "'${preset.label}' 프리셋 적용!")
                        },
                        label = { Text(preset.label, fontSize = 12.sp) },
                    )
                }
            }

            // 🧠 인텔리전스 스마트 코치 배너
            Card(colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.secondaryContainer)) {
                Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Text("🧠 스마트 코치", style = MaterialTheme.typography.labelLarge, fontWeight = FontWeight.Bold)
                        Text("준비도 ${coach.readinessScore}%", style = MaterialTheme.typography.labelMedium)
                    }
                    LinearProgressIndicator(
                        progress = { coach.readinessScore / 100f },
                        modifier = Modifier.fillMaxWidth(),
                    )
                    Text("👉 ${coach.nextActionTitle}", fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                    Text(coach.nextActionDetail, fontSize = 12.sp)
                }
            }

            Text(step.title, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
            Text(step.description, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)

            for (inp in step.inputs) {
                OutlinedTextField(
                    value = vm.input(inp.id),
                    onValueChange = { vm.setInput(inp.id, it) },
                    label = { Text(inp.label + if (inp.optional) " (선택)" else " (필수)") },
                    placeholder = { Text("이전 단계 AI 응답을 붙여넣으세요.") },
                    minLines = 3,
                    maxLines = 7,
                    trailingIcon = {
                        IconButton(onClick = { clipboard.getText()?.let { vm.setInput(inp.id, it.text) } }) {
                            Icon(Icons.Default.ContentPaste, "클립보드 붙여넣기")
                        }
                    },
                    modifier = Modifier.fillMaxWidth(),
                )
            }

            Text(
                "완성된 프롬프트 (%,d자)".format(prompt.getOrNull()?.length ?: 0),
                style = MaterialTheme.typography.labelLarge,
            )
            Card(colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceVariant)) {
                SelectionContainer {
                    Text(
                        prompt.getOrElse { "프롬프트 생성 오류:\n${it.message}" },
                        fontSize = 13.sp,
                        lineHeight = 19.sp,
                        modifier = Modifier
                            .padding(12.dp)
                            .fillMaxWidth()
                            .heightIn(min = 140.dp),
                    )
                }
            }
        }

        Row(
            Modifier
                .fillMaxWidth()
                .padding(12.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Button(
                onClick = {
                    prompt.getOrNull()?.let {
                        clipboard.setText(AnnotatedString(it))
                        toast(context, "✅ 복사 완료! ${vm.activePackMeta.pasteGuide}")
                    }
                },
                enabled = prompt.isSuccess,
                modifier = Modifier.weight(1f),
            ) {
                Icon(Icons.Default.ContentCopy, null)
                Spacer(Modifier.width(6.dp))
                Text("프롬프트 복사", fontWeight = FontWeight.Bold)
            }
            OutlinedButton(
                onClick = { prompt.getOrNull()?.let { shareText(context, it, step.title) } },
                enabled = prompt.isSuccess,
            ) {
                Icon(Icons.Default.Share, "공유")
            }
            if (vm.stepIndex < vm.activeSteps.lastIndex) {
                OutlinedButton(onClick = { vm.stepIndex += 1 }) {
                    Text("다음")
                    Icon(Icons.AutoMirrored.Filled.ArrowForward, null)
                }
            }
        }
    }
}

// ---------------- 3. 통합 분할 도우미 탭 (SHOT / TRACK / OPTION / TASK) ----------------

@Composable
private fun SplitterScreen(vm: MainViewModel, modifier: Modifier) {
    val clipboard = LocalClipboardManager.current
    val context = LocalContext.current
    val blocks = vm.blocks
    val doneSet = vm.packState.doneBlocks.toSet()

    Column(modifier.padding(horizontal = 16.dp)) {
        OutlinedTextField(
            value = vm.packState.blocksOutput,
            onValueChange = vm::setBlocksOutput,
            label = { Text(vm.activePackMeta.splitterLabel) },
            placeholder = { Text("Claude/ChatGPT 응답 전체를 붙여넣으면 SHOT·TRACK·OPTION·TASK별로 자동 분할합니다.") },
            minLines = 3,
            maxLines = 5,
            trailingIcon = {
                IconButton(onClick = { clipboard.getText()?.let { vm.setBlocksOutput(it.text) } }) {
                    Icon(Icons.Default.ContentPaste, "붙여넣기")
                }
            },
            modifier = Modifier
                .fillMaxWidth()
                .padding(top = 12.dp),
        )

        Row(
            Modifier
                .fillMaxWidth()
                .padding(vertical = 8.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Text(
                if (blocks.isEmpty()) "항목을 붙여넣어 주세요" else "완료 ${doneSet.size} / ${blocks.size}",
                modifier = Modifier.weight(1f),
                style = MaterialTheme.typography.bodySmall,
            )
            OutlinedButton(onClick = { vm.loadSampleBlocks() }) { Text("샘플 보기") }
        }

        val current = blocks.getOrNull(vm.blockIndex.coerceIn(0, (blocks.size - 1).coerceAtLeast(0)))
        if (current != null) {
            Card(Modifier.fillMaxWidth().heightIn(max = 230.dp)) {
                Column(Modifier.verticalScroll(rememberScrollState()).padding(12.dp)) {
                    Text("[${current.kind}] ${current.title}", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                    SelectionContainer { Text(current.body, fontSize = 13.sp) }
                }
            }
            Row(
                Modifier
                    .fillMaxWidth()
                    .padding(vertical = 8.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                OutlinedButton(onClick = {
                    vm.takeCurrentBlock(advance = false)?.let {
                        clipboard.setText(AnnotatedString(it.cleanPrompt))
                        toast(context, "${it.title} 복사 (메모 제외)")
                    }
                }) { Text("이 항목 복사") }
                Button(
                    onClick = {
                        vm.takeCurrentBlock(advance = true)?.let {
                            clipboard.setText(AnnotatedString(it.cleanPrompt))
                            toast(context, "✅ ${it.title} 복사 → 다음 항목 이동")
                        }
                    },
                    modifier = Modifier.weight(1f),
                ) { Text("복사하고 다음 항목 →") }
            }
        }

        LazyColumn(Modifier.weight(1f), contentPadding = PaddingValues(bottom = 8.dp)) {
            itemsIndexed(blocks) { idx, block ->
                Row(
                    Modifier
                        .fillMaxWidth()
                        .clickable { vm.blockIndex = idx }
                        .padding(vertical = 2.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Checkbox(checked = idx in doneSet, onCheckedChange = { vm.toggleBlockDone(idx) })
                    Text(
                        "[${block.kind}] ${block.title}",
                        color = if (idx == vm.blockIndex) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurface,
                        style = MaterialTheme.typography.bodyMedium,
                    )
                }
            }
        }
    }
}

// ---------------- 4. 인텔리전스 도움말 센터 탭 ----------------

@Composable
private fun HelpScreen(vm: MainViewModel, modifier: Modifier) {
    val coach = vm.coach
    val faqs = vm.filteredHelpItems

    LazyColumn(
        modifier = modifier.padding(horizontal = 16.dp),
        contentPadding = PaddingValues(vertical = 12.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        item {
            OutlinedTextField(
                value = vm.helpQuery,
                onValueChange = { vm.helpQuery = it },
                label = { Text("궁금한 노하우 검색 (예: Suno 발음, 얼굴 고정, 슬로건)") },
                leadingIcon = { Icon(Icons.Default.Search, null) },
                singleLine = true,
                modifier = Modifier.fillMaxWidth(),
            )
        }

        item {
            Row(
                modifier = Modifier.horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                for (q in vm.engine.helpKb.quickQuestions) {
                    AssistChip(onClick = { vm.helpQuery = q }, label = { Text(q, fontSize = 12.sp) })
                }
                if (vm.helpQuery.isNotBlank()) {
                    AssistChip(onClick = { vm.helpQuery = "" }, label = { Text("전체 보기") })
                }
            }
        }

        for (pb in coach.playbooks) {
            item {
                Card(colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.primaryContainer)) {
                    Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        Text("🎯 ${pb.name} (${pb.badge})", fontWeight = FontWeight.Bold, fontSize = 14.sp)
                        for (st in pb.steps) {
                            Text(st, fontSize = 12.sp)
                        }
                    }
                }
            }
        }

        itemsIndexed(faqs) { _, item ->
            Card(Modifier.fillMaxWidth()) {
                Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text("Q. ${item.title}", fontWeight = FontWeight.Bold, fontSize = 14.sp)
                    Text(item.answer, fontSize = 13.sp, lineHeight = 19.sp)
                }
            }
        }
    }
}

private fun toast(context: Context, text: String) =
    Toast.makeText(context, text, Toast.LENGTH_SHORT).show()

private fun shareText(context: Context, text: String, title: String) {
    val intent = Intent(Intent.ACTION_SEND).apply {
        type = "text/plain"
        putExtra(Intent.EXTRA_TEXT, text)
        putExtra(Intent.EXTRA_SUBJECT, title)
    }
    context.startActivity(Intent.createChooser(intent, title))
}
