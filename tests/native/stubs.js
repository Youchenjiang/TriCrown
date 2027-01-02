/**
 * Just enough of Android and React Native for the Java code of react-native-tcp-socket to run on
 * a computer: its sockets are real, and what it asks of Android is written down.
 */

const bridge = name => `com/facebook/react/bridge/${name}`;
const plain = {
  'android/annotation/SuppressLint': 'public @interface SuppressLint { String[] value(); }',
  'androidx/annotation/NonNull': 'public @interface NonNull {}',
  'androidx/annotation/Nullable': 'public @interface Nullable {}',
  'javax/annotation/Nullable': 'public @interface Nullable {}',
  'android/os/Build': `public class Build {
    public static class VERSION { public static int SDK_INT = 34; }
    public static class VERSION_CODES { public static final int R = 30; }
  }`,
  'android/util/Log': `public class Log {
    public static int e(String tag, String message, Throwable error) { return 0; }
    public static int e(String tag, String message) { return 0; }
  }`,
  'android/util/Base64': `public class Base64 {
    public static final int NO_WRAP = 2;
    public static byte[] decode(String text, int flags) { return java.util.Base64.getDecoder().decode(text); }
    public static String encodeToString(byte[] data, int flags) { return java.util.Base64.getEncoder().encodeToString(data); }
  }`,
  'android/content/Context': `public class Context {
    public static final String CONNECTIVITY_SERVICE = "connectivity";
    public Object getSystemService(String name) { return android.net.ConnectivityManager.ONLY; }
  }`,
  'android/net/Network': `public class Network {
    public void bindSocket(java.net.Socket socket) {}
  }`,
  'android/net/LinkAddress': `public class LinkAddress {
    public java.net.InetAddress getAddress() { return java.net.InetAddress.getLoopbackAddress(); }
  }`,
  'android/net/LinkProperties': `public class LinkProperties {
    public java.util.List<LinkAddress> getLinkAddresses() { return java.util.List.of(new LinkAddress()); }
    public java.net.Inet4Address getDhcpServerAddress() { return null; }
    public String getInterfaceName() { return ConnectivityManager.ONLY.name; }
  }`,
  'android/net/NetworkCapabilities': `public class NetworkCapabilities {
    public static final int TRANSPORT_CELLULAR = 0, TRANSPORT_WIFI = 1, TRANSPORT_ETHERNET = 3, TRANSPORT_VPN = 4;
    public boolean hasTransport(int type) { return type == ConnectivityManager.ONLY.transport; }
  }`,
  'android/net/NetworkRequest': `public class NetworkRequest {
    public static class Builder {
      public Builder addTransportType(int type) { return this; }
      public NetworkRequest build() { return new NetworkRequest(); }
    }
  }`,
  'android/net/ConnectivityManager': `public class ConnectivityManager {
    public static final ConnectivityManager ONLY = new ConnectivityManager();
    /** What the whole app was tied to */
    public volatile Network bound = null;
    private final Network wifi = new Network();
    /** The connection it is on, and by what means */
    public String name = "nothing";
    public int transport = NetworkCapabilities.TRANSPORT_WIFI;
    public void joinWith(int transport) throws java.net.SocketException {
      this.transport = transport;
      for (java.net.NetworkInterface one : java.util.Collections.list(java.net.NetworkInterface.getNetworkInterfaces()))
        if (one.isUp() && !one.isLoopback() && one.inetAddresses().anyMatch(address -> address instanceof java.net.Inet4Address))
          name = one.getName();
    }
    public static class NetworkCallback {
      public void onAvailable(Network network) {}
      public void onUnavailable() {}
    }
    public Network[] getAllNetworks() { return new Network[] { wifi }; }
    public NetworkCapabilities getNetworkCapabilities(Network network) { return new NetworkCapabilities(); }
    public LinkProperties getLinkProperties(Network network) { return new LinkProperties(); }
    public void requestNetwork(NetworkRequest request, NetworkCallback callback) { callback.onAvailable(wifi); }
    public boolean bindProcessToNetwork(Network network) { bound = network; return true; }
  }`,
  [bridge('ReactMethod')]: 'public @interface ReactMethod {}',
  [bridge('Promise')]:
    'public interface Promise { void resolve(Object value); void reject(Throwable error); }',
  [bridge('ReadableArray')]:
    'public interface ReadableArray { int size(); String getString(int i); }',
  [bridge('ReadableMap')]: `public interface ReadableMap {
    boolean hasKey(String key);
    String getString(String key);
    int getInt(String key);
    boolean getBoolean(String key);
    ReadableMap getMap(String key);
    ReadableArray getArray(String key);
  }`,
  [bridge('WritableMap')]:
    `public class WritableMap extends java.util.HashMap<String, Object> implements ReadableMap {
    public boolean hasKey(String key) { return containsKey(key); }
    public String getString(String key) { return (String) get(key); }
    public int getInt(String key) { return (Integer) get(key); }
    public boolean getBoolean(String key) { return (Boolean) get(key); }
    public ReadableMap getMap(String key) { return (ReadableMap) get(key); }
    public ReadableArray getArray(String key) { return (ReadableArray) get(key); }
    public void putString(String key, String value) { put(key, value); }
    public void putInt(String key, int value) { put(key, value); }
    public void putBoolean(String key, boolean value) { put(key, value); }
    public void putMap(String key, ReadableMap value) { put(key, value); }
  }`,
  [bridge('Arguments')]:
    'public class Arguments { public static WritableMap createMap() { return new WritableMap(); } }',
  [bridge('ReactContext')]: `public class ReactContext extends android.content.Context {
    /** Everything told to the JavaScript side */
    public final java.util.List<String> told = java.util.Collections.synchronizedList(new java.util.ArrayList<>());
    @SuppressWarnings("unchecked")
    public <T> T getJSModule(Class<T> type) {
      return (T) (com.facebook.react.modules.core.DeviceEventManagerModule.RCTDeviceEventEmitter)
        (event, data) -> told.add(event + " " + data);
    }
  }`,
  [bridge('ReactApplicationContext')]:
    'public class ReactApplicationContext extends ReactContext {}',
  [bridge('ReactContextBaseJavaModule')]: `public abstract class ReactContextBaseJavaModule {
    public ReactContextBaseJavaModule(ReactApplicationContext context) {}
    public void initialize() {}
    public void invalidate() {}
    public abstract String getName();
  }`,
  'com/facebook/react/modules/core/DeviceEventManagerModule': `public class DeviceEventManagerModule {
    public interface RCTDeviceEventEmitter { void emit(String event, Object data); }
  }`,
  // Nothing here is encrypted, and the real one needs Android's key store
  'com/asterinet/react/tcpsocket/SSLCertificateHelper': `class SSLCertificateHelper {
    static javax.net.ssl.SSLServerSocketFactory createServerSocketFactory(android.content.Context context, String uri) { return null; }
    static javax.net.ssl.SSLSocketFactory createBlindSocketFactory() { return null; }
    static javax.net.ssl.SSLSocketFactory createCustomTrustedSocketFactory(android.content.Context context, ResolvableOption ca, ResolvableOption key, ResolvableOption cert, KeystoreInfo info) { return null; }
    static com.facebook.react.bridge.ReadableMap getCertificateInfo(java.net.Socket socket, boolean isPeer) { return null; }
    static boolean hasIdentity(com.facebook.react.bridge.ReadableMap options) { return false; }
  }`,
};

module.exports = Object.entries(plain).map(([name, code]) => {
  const slash = name.lastIndexOf('/');
  return {
    file: `${name}.java`,
    code: `package ${name.slice(0, slash).replace(/\//g, '.')};\n\n${code}\n`,
  };
});
