/**
 * Capacitor configuration for packaging VeloSync into a native Android APK.
 * See README.md for step-by-step instructions (local Android Studio or GitHub Actions).
 */
const config = {
  appId: 'id.rvnno.velosync',
  appName: 'VeloSync',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  plugins: {
    BluetoothLe: {
      displayStrings: {
        scanning: 'Memindai smartwatch terdekat...',
        cancel: 'Batal',
        availableDevices: 'Smartwatch ditemukan',
        noDeviceFound: 'Tidak ada smartwatch ditemukan',
      },
    },
  },
}

export default config
