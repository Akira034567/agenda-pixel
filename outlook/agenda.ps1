<#
  Le o calendario padrao do Outlook CLASSICO por COM e escreve JSON na saida.

  Sem -Loop: uma leitura e sai.
  Com -Loop: segura o objeto COM (o Outlook escondido nao sobe e desce a cada leitura) e escreve
  uma linha JSON (NDJSON) a cada -Intervalo segundos. Erro vira {"erro": "..."}; o loop nao cai.

  Nao le Body nem destinatarios: sao os campos que disparam o aviso de seguranca do Outlook.
#>
param(
  [switch]$Loop,
  [int]$Intervalo = 60,
  [int]$Dias = 14
)

$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

# OlFolderCalendar
$CALENDARIO = 9
# OlMeetingStatus: 5 = olMeetingCanceled, 7 = olMeetingReceivedAndCanceled
$CANCELADA = @(5, 7)
# OlResponseStatus: 4 = olResponseDeclined
$RECUSADA = 4
$LIMITE_ITENS = 500

$script:outlook = $null

function Get-OutlookApp {
  if ($null -ne $script:outlook) {
    try {
      $null = $script:outlook.Version
      return $script:outlook
    } catch {
      $script:outlook = $null
    }
  }
  $script:outlook = New-Object -ComObject Outlook.Application
  return $script:outlook
}

# O Outlook classico aqui e' so' a fonte da agenda: fica aberto escondido e, com os avisos
# ligados, abre a propria janela de lembretes e os alertas de e-mail por cima da tela, em dobro
# com o aviso do widget. Desliga os tres, so' no Outlook classico: o novo Outlook, a web e o
# celular continuam avisando. Para voltar, por 1 nos tres valores (ou pelas telas citadas).
$AVISOS_DO_OUTLOOK = @(
  # Arquivo > Opcoes > Avancado > Lembretes > "Mostrar lembretes" (KB 2787708)
  @{ Chave = 'HKCU:\Software\Microsoft\Office\16.0\Outlook\Options\Reminders'; Nome = 'Type' },
  # Arquivo > Opcoes > Email > "Exibir um Alerta da Area de Trabalho"
  @{ Chave = 'HKCU:\Software\Microsoft\Office\16.0\Outlook\Preferences'; Nome = 'NewmailDesktopAlerts' },
  # Configuracoes do Windows > Sistema > Notificacoes > Outlook (o classico)
  @{ Chave = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Notifications\Settings\Microsoft.Office.OUTLOOK.EXE.15'; Nome = 'Enabled' }
)

function Disable-AvisosDoOutlook {
  foreach ($aviso in $AVISOS_DO_OUTLOOK) {
    try {
      # So' cria a chave se faltar: New-Item -Force numa chave que existe apaga os valores dela.
      if (-not (Test-Path $aviso.Chave)) { $null = New-Item -Path $aviso.Chave -Force }
      Set-ItemProperty -Path $aviso.Chave -Name $aviso.Nome -Value 0 -Type DWord
    } catch {
      # sem permissao: a leitura da agenda segue
    }
  }
}

function Format-Data([datetime]$d) {
  return ([DateTimeOffset]$d).ToString('yyyy-MM-ddTHH:mm:sszzz')
}

function Read-Agenda {
  $app = Get-OutlookApp
  $pasta = $app.GetNamespace('MAPI').GetDefaultFolder($CALENDARIO)
  $itens = $pasta.Items
  # A ordem importa: Sort antes de IncludeRecurrences, senao as recorrencias nao se expandem.
  $itens.Sort('[Start]')
  $itens.IncludeRecurrences = $true

  $inicio = (Get-Date).Date
  $fim = $inicio.AddDays($Dias)
  # O Restrict espera a data no formato da configuracao regional (pt-BR: dd/MM/yyyy HH:mm).
  $filtro = "[Start] < '{0}' AND [End] > '{1}'" -f $fim.ToString('g'), $inicio.ToString('g')
  $filtrados = $itens.Restrict($filtro)

  $eventos = New-Object System.Collections.Generic.List[object]
  # Com IncludeRecurrences o Count nao vale: percorrer por GetFirst/GetNext.
  $item = $filtrados.GetFirst()
  $lidos = 0
  while ($null -ne $item -and $lidos -lt $LIMITE_ITENS) {
    $lidos++
    try {
      $status = [int]$item.MeetingStatus
      $resposta = [int]$item.ResponseStatus
      if ($CANCELADA -notcontains $status -and $resposta -ne $RECUSADA) {
        $eventos.Add([ordered]@{
          titulo     = [string]$item.Subject
          inicio     = Format-Data $item.Start
          fim        = Format-Data $item.End
          local      = [string]$item.Location
          diaInteiro = [bool]$item.AllDayEvent
          ocupado    = [int]$item.BusyStatus
          recorrente = [bool]$item.IsRecurring
          reuniao    = ($status -ne 0)
        })
      }
    } catch {
      # item corrompido ou sem permissao: segue para o proximo
    }
    $item = $filtrados.GetNext()
  }

  return [ordered]@{
    ok           = $true
    atualizadoEm = Format-Data (Get-Date)
    eventos      = $eventos.ToArray()
  }
}

function Write-Linha($objeto) {
  $json = $objeto | ConvertTo-Json -Depth 5 -Compress
  [Console]::Out.WriteLine($json)
  [Console]::Out.Flush()
}

function Invoke-Leitura {
  try {
    Write-Linha (Read-Agenda)
  } catch {
    $script:outlook = $null
    Write-Linha ([ordered]@{ ok = $false; erro = $_.Exception.Message })
  }
}

# Antes do primeiro New-Object: o Outlook le estas opcoes ao abrir.
Disable-AvisosDoOutlook

if (-not $Loop) {
  Invoke-Leitura
  exit 0
}

while ($true) {
  Invoke-Leitura
  Start-Sleep -Seconds $Intervalo
}
