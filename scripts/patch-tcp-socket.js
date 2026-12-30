/**
 * Runs after every install: stops react-native-tcp-socket from closing the app on Android
 *
 * Its Java code throws when it is asked about a socket it does not hold, for example to clean up
 * after a connection that could not be made, and nothing catches that. A lost connection is
 * ordinary for a game on Wi-Fi, so such calls are ignored here instead. Sockets are also let go
 * once they are closed, or each one would keep its threads until the app ends.
 *
 * It also stops the package from spoiling later rooms:
 * - Asked to connect over the Wi-Fi, it tied the whole app to the Wi-Fi of that moment. Once that
 *   had gone away, even if only to come back, Android refused the app every new socket until it
 *   was started again. Tying the one socket, which it does as well, is enough.
 * - When JavaScript started anew, open servers stayed behind and kept their port.
 *
 * And it adds `getAddresses`, because nothing else in the app can tell where a phone is found that
 * shares its hotspot. It needs no permission that the package does not have already.
 *
 * The package is pinned to one version. This stops the install if its code is not as expected.
 */

const fs = require('fs');
const path = require('path');

const FOLDER = path.join(
  __dirname,
  '../node_modules/react-native-tcp-socket/android/src/main/java/com/asterinet/react/tcpsocket'
);
const MARK = '// Patched by scripts/patch-tcp-socket.js, third version';

const MODULE_CHANGES = [
  [
    `        TcpSocketClient socketClient = getTcpClient(cId);
        byte[] data`,
    `        TcpSocketClient socketClient = findTcpClient(cId);
        if (socketClient == null) {
            tcpEvtListener.onWritten(cId, msgId, new IOException("Socket is closed"));
            return;
        }
        byte[] data`,
  ],
  [
    `                TcpSocketClient socketClient = getTcpClient(cId);
                socketClient.destroy();`,
    `                TcpSocketClient socketClient = findTcpClient(cId);
                if (socketClient == null) return;
                socketClient.destroy();
                socketMap.remove(cId);`,
  ],
  [
    `                TcpSocketServer socketServer = getTcpServer(cId);
                socketServer.close();`,
    `                if (!(socketMap.get(cId) instanceof TcpSocketServer)) return;
                TcpSocketServer socketServer = getTcpServer(cId);
                socketServer.close();`,
  ],
  [
    `        final TcpSocketClient client = getTcpClient(cId);
        try {
            client.setNoDelay(noDelay);`,
    `        final TcpSocketClient client = findTcpClient(cId);
        if (client == null) return;
        try {
            client.setNoDelay(noDelay);`,
  ],
  [
    `        final TcpSocketClient client = getTcpClient(cId);
        try {
            client.setKeepAlive(enable, initialDelay);`,
    `        final TcpSocketClient client = findTcpClient(cId);
        if (client == null) return;
        try {
            client.setKeepAlive(enable, initialDelay);`,
  ],
  [
    `        TcpSocketClient client = getTcpClient(cId);
        client.pause();`,
    `        TcpSocketClient client = findTcpClient(cId);
        if (client != null) client.pause();`,
  ],
  [
    `        TcpSocketClient client = getTcpClient(cId);
        client.resume();`,
    `        TcpSocketClient client = findTcpClient(cId);
        if (client != null) client.resume();`,
  ],
  [
    `    private TcpSocketClient getTcpClient(final int id) {`,
    `    ${MARK}
    @Nullable
    private TcpSocketClient findTcpClient(final int id) {
        TcpSocket socket = socketMap.get(id);
        return socket instanceof TcpSocketClient ? (TcpSocketClient) socket : null;
    }

    private TcpSocketClient getTcpClient(final int id) {`,
  ],
  [
    `    private void requestNetwork(`,
    `    @Override
    public void invalidate() {
        for (TcpSocket socket : socketMap.values()) {
            if (socket instanceof TcpSocketServer) ((TcpSocketServer) socket).close();
            else ((TcpSocketClient) socket).destroy();
        }
        socketMap.clear();
        super.invalidate();
    }

    private void requestNetwork(`,
  ],
  [
    `    private void requestNetwork(final int`,
    `    /** Every IPv4 address, a line each: name of the connection, address, what it is for */
    @SuppressWarnings("unused")
    @ReactMethod
    public void getAddresses(Promise promise) {
        try {
            // Networks this phone joined. A hotspot is not among them, since it belongs to the phone.
            Map<String, String> kinds = new HashMap<>();
            ConnectivityManager cm = (ConnectivityManager) mReactContext.getSystemService(Context.CONNECTIVITY_SERVICE);
            for (Network network : cm.getAllNetworks()) {
                LinkProperties properties = cm.getLinkProperties(network);
                NetworkCapabilities can = cm.getNetworkCapabilities(network);
                if (properties == null || properties.getInterfaceName() == null) continue;
                boolean isFarAway = can == null
                    || can.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR)
                    || can.hasTransport(NetworkCapabilities.TRANSPORT_VPN);
                kinds.put(properties.getInterfaceName(), isFarAway ? "far" : "joined");
            }
            StringBuilder lines = new StringBuilder();
            Enumeration<NetworkInterface> all = NetworkInterface.getNetworkInterfaces();
            while (all != null && all.hasMoreElements()) {
                NetworkInterface one = all.nextElement();
                try {
                    if (!one.isUp() || one.isLoopback()) continue;
                } catch (SocketException e) {
                    continue; // Gone in the meantime
                }
                String kind = kinds.get(one.getName());
                Enumeration<InetAddress> addresses = one.getInetAddresses();
                while (addresses.hasMoreElements()) {
                    InetAddress address = addresses.nextElement();
                    if (!(address instanceof Inet4Address)) continue;
                    lines.append(one.getName()).append(' ').append(address.getHostAddress())
                        .append(' ').append(kind == null ? "shared" : kind).append('\\n');
                }
            }
            promise.resolve(lines.toString());
        } catch (Exception e) {
            promise.reject(e);
        }
    }

    private void requestNetwork(final int`,
  ],
  [
    `        awaitingNetwork.await();`,
    `        awaitingNetwork.await();
        exec.shutdownNow();`,
  ],
];

/** Each of these ties the whole app to one network */
const TIE = /^ *cm\.bindProcessToNetwork\(\w+\);\n/gm;
const TIES = 7;

const SERVER_CHANGES = [
  [
    `            serverSocket = new ServerSocket(port, 50, localInetAddress);`,
    `            // Before it takes the port, or connections of the last room may still hold that
            serverSocket = new ServerSocket();
            try {
                serverSocket.setReuseAddress(true);
                serverSocket.bind(new InetSocketAddress(localInetAddress, port), 50);
            } catch (IOException e) {
                serverSocket.close();
                listenExecutor.shutdown();
                throw e;
            }`,
  ],
  [
    `import java.net.InetAddress;`,
    `import java.net.InetAddress;\nimport java.net.InetSocketAddress;`,
  ],
  [
    `                mReceiverListener.onClose(getId(), null);`,
    `                listenExecutor.shutdown();
                mReceiverListener.onClose(getId(), null);`,
  ],
];

function change(code, changes) {
  for (const [before, after] of changes) {
    if (code.split(before).length !== 2) {
      throw new Error(`react-native-tcp-socket has changed, cannot patch:\n${before}`);
    }
    code = code.replace(before, () => after);
  }
  return code;
}

/** Patch the Java code in a folder, unless that was done before */
function patch(folder) {
  const moduleFile = path.join(folder, 'TcpSocketModule.java');
  const serverFile = path.join(folder, 'TcpSocketServer.java');
  let code = fs.readFileSync(moduleFile, 'utf8');
  if (code.includes(MARK)) return;
  if (code.includes('// Patched by')) {
    throw new Error('Patched by an older version: delete node_modules/react-native-tcp-socket');
  }
  if ((code.match(TIE) ?? []).length !== TIES) {
    throw new Error('react-native-tcp-socket has changed the way it ties the app to a network');
  }
  code = change(code.replace(TIE, ''), MODULE_CHANGES);
  const serverCode = change(fs.readFileSync(serverFile, 'utf8'), SERVER_CHANGES);
  fs.writeFileSync(serverFile, serverCode);
  fs.writeFileSync(moduleFile, code);
}

module.exports = { patch };
if (require.main === module) patch(FOLDER);
