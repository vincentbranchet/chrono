<#
.SYNOPSIS
    Deploys Chrono to the Raspberry from this PC (see README, "Mettre à jour").

.DESCRIPTION
    By default, deploys the version built by CI for the current commit (HEAD), which must
    already be pushed to origin/main. If that version is not published yet, nothing changes on
    the Raspberry. Messages are in French: they are shown to the user.

.PARAMETER User
    SSH account on the Raspberry. Default: CHRONO_SSH_USER, then BIBLI_SSH_USER.

.PARAMETER Version
    Version to deploy instead of the current commit, for instance sha-a1b2c3d (rollback).

.PARAMETER Config
    Also copies the configuration (Caddy site, mDNS alias service) and reloads Caddy.
    Required for the first installation, then whenever these files change.

.EXAMPLE
    .\deploy\deploy.ps1
    .\deploy\deploy.ps1 -Config
    .\deploy\deploy.ps1 -Version sha-a1b2c3d
#>
[CmdletBinding()]
param(
    [string]$Server = 'home.local',
    [string]$User,
    [string]$Version,
    [switch]$Config
)

$ErrorActionPreference = 'Stop'

function Invoke-Native {
    param([string]$Program, [string[]]$Arguments)
    & $Program @Arguments
    if ($LASTEXITCODE -ne 0) { throw "« $Program $($Arguments -join ' ') » a échoué (code $LASTEXITCODE)." }
}

function Get-UserSetting([string]$Name) {
    # Read from the process first, then from the Windows account: a terminal opened before the
    # variable was set does not see it.
    $value = [Environment]::GetEnvironmentVariable($Name)
    if (-not $value) { $value = [Environment]::GetEnvironmentVariable($Name, 'User') }
    return $value
}

if (-not $User) { $User = Get-UserSetting 'CHRONO_SSH_USER' }
if (-not $User) { $User = Get-UserSetting 'BIBLI_SSH_USER' }
if (-not $User) {
    throw "Indiquer le compte du Raspberry : -User <nom>, ou la variable d'environnement CHRONO_SSH_USER (ou BIBLI_SSH_USER)."
}
if ($User -notmatch '^[a-z_][a-z0-9_-]*$') {
    throw "Compte du Raspberry invalide : « $User ». Mettre le vrai nom du compte (celui de « ssh <compte>@$Server »)."
}
$target = "$User@$Server"

# Paths relative to the repository: scp would take the "C:" of a Windows path for a host name.
Push-Location (Split-Path -Parent $PSScriptRoot)
try {
    if (-not $Version) {
        Invoke-Native git @('fetch', '--quiet', 'origin', 'main')
        $local = (git rev-parse HEAD).Trim()
        $remote = (git rev-parse origin/main).Trim()
        if ($local -ne $remote) {
            throw "Le commit courant ($($local.Substring(0, 7))) n'est pas celui de origin/main ($($remote.Substring(0, 7))). Pousser d'abord, ou préciser -Version."
        }
        if (git status --porcelain) {
            Write-Warning "Des modifications ne sont pas commitées : elles ne seront pas déployées."
        }
        $Version = 'sha-' + $local.Substring(0, 7)
    }
    if ($Version -notmatch '^sha-[0-9a-f]{7}$') {
        throw "Version invalide : $Version (attendu : sha-xxxxxxx)."
    }

    if ($Config) {
        Write-Host "Copie de la configuration vers $target..."
        Invoke-Native ssh @($target, 'mkdir -p ~/chrono ~/www ~/socle/sites')
        Invoke-Native scp @('deploy/chrono-alias.service', "${target}:chrono/")
        Invoke-Native scp @('deploy/chrono.caddy', "${target}:socle/sites/")
        # The socle must import ~/socle/sites and mount ~/www (README, "Prérequis").
        # Checked by exit code: Windows PowerShell drops nested double quotes passed to ssh.
        & ssh $target 'docker exec caddy test -d /etc/caddy/sites -a -d /srv/www'
        if ($LASTEXITCODE -ne 0) {
            throw "Le socle ne charge pas encore ~/socle/sites ni ~/www : mettre à jour le socle depuis le dépôt bibli (README de Chrono, Prérequis)."
        }
        Invoke-Native ssh @($target, 'docker exec caddy caddy reload --config /etc/caddy/Caddyfile')
    }

    Write-Host "Déploiement de $Version sur $target..."
    Invoke-Native scp @('deploy/update.sh', "${target}:chrono/update.sh")
    Invoke-Native ssh @($target, "bash ~/chrono/update.sh $Version")
} finally {
    Pop-Location
}
