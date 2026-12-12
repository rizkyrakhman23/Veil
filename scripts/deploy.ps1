param(
  [Parameter(Mandatory=$true)]
  [ValidateSet("onyx","mainnet")]
  [string]$Network,
  [string]$KeyName = "vigil-deployer",
  [string]$DeployerAddr = "g17jy52z95k4d7y4c25n9els05nfw40layx8ymjr",
  [ValidateSet("layer1","layer2","all")]
  [string]$Stage = "all"
)

$ErrorActionPreference = "Continue"
$gnokey = "C:\Users\rizkyrakhman\tools\bin\gnokey.exe"
$root = Split-Path -Parent $PSScriptRoot
if ($Network -eq "onyx") {
  $chainId = "onyx-1"
  $remote  = "https://gno.rpc.testnet.cumulo.me:443"
} else {
  $chainId = "gnoland-1"
  $remote  = "https://rpc.gno.land:443"
}

New-Item -ItemType Directory -Force -Path "$root\secrets" | Out-Null
$tmpPass = "$root\secrets\.tmp_pass"
[System.IO.File]::WriteAllText($tmpPass, "`n")

function Deploy-Pkg($pkgPath, $pkgDir, $gasWanted, $gasFee, $maxDeposit) {
  Write-Output "`n--> Deploying $pkgPath from $pkgDir..."
  $cmd = "`"$gnokey`" maketx addpkg -pkgpath `"$pkgPath`" -pkgdir `"$pkgDir`" -gas-fee $gasFee -gas-wanted $gasWanted -max-deposit $maxDeposit -broadcast -chainid `"$chainId`" -remote `"$remote`" --insecure-password-stdin `"$KeyName`" < `"$tmpPass`" 2>&1"
  Write-Output (cmd /c $cmd | Out-String)
}

try {
  if ($Stage -eq "layer1" -or $Stage -eq "all") {
    Deploy-Pkg "gno.land/p/$DeployerAddr/veil/groth16" "$root\gno\p\groth16" "60000000" "1000000ugnot" "5000000ugnot"
    if ($Network -eq "mainnet" -and $Stage -eq "all") {
      Write-Output "`nNOTE: On gnoland-1 Mainnet, wait for GPAS approval at:"
      Write-Output "  https://gpas.gno.land/?path=gno.land/p/$DeployerAddr/veil/groth16"
      Write-Output "Then run again with -Stage layer2 to deploy r/veil/v1."
      return
    }
  }
  if ($Stage -eq "layer2" -or $Stage -eq "all") {
    Deploy-Pkg "gno.land/r/$DeployerAddr/veil/v1" "$root\gno\r\veil" "90000000" "1000000ugnot" "6000000ugnot"
  }
} finally {
  Remove-Item $tmpPass -Force -ErrorAction SilentlyContinue
}
