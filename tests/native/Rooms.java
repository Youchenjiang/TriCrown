import android.net.ConnectivityManager;
import com.asterinet.react.tcpsocket.TcpSocketModule;
import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.WritableMap;
import java.io.FileDescriptor;
import java.io.IOException;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.SocketAddress;
import java.net.SocketException;
import java.net.SocketImpl;

/** Opens and joins rooms with the package as it is on the phone, and prints how each case went */
public class Rooms {
    static int port;
    static int nextId = 0;

    static class Phone {
        final ReactApplicationContext context = new ReactApplicationContext();
        final TcpSocketModule module = new TcpSocketModule(context);

        Phone() {
            module.initialize();
        }

        /** The id of the server, once it listens or could not */
        int listen() throws Exception {
            WritableMap options = new WritableMap();
            options.putInt("port", port);
            options.putString("host", "0.0.0.0");
            int id = nextId++;
            module.listen(id, options);
            hear(id, "listening", "error");
            return id;
        }

        String join(int port) throws Exception {
            WritableMap options = new WritableMap();
            options.putString("host", "127.0.0.1");
            options.putInt("port", port);
            options.putString("interface", "wifi");
            int id = nextId++;
            module.connect(id, "127.0.0.1", port, options);
            return hear(id, "connect", "error");
        }

        String hear(int id, String... events) throws Exception {
            for (int i = 0; i < 1000; i++) {
                synchronized (context.told) {
                    for (String told : context.told)
                        for (String event : events)
                            if (told.startsWith(event) && told.matches(".*\\bid=" + id + "[,}].*")) return told;
                }
                Thread.sleep(5);
            }
            return "nothing";
        }

        String addresses() {
            String[] told = {null};
            module.getAddresses(new Promise() {
                public void resolve(Object value) { told[0] = (String) value; }
                public void reject(Throwable error) { told[0] = "failed: " + error; }
            });
            return told[0];
        }

        /** What is said of the connection that Android did join, or none on a computer without any */
        String kindOfJoined() {
            String name = ConnectivityManager.ONLY.name;
            for (String line : addresses().split("\n"))
                if (line.startsWith(name + " ")) return line.substring(line.lastIndexOf(' ') + 1);
            return "none";
        }

        String lastError() {
            synchronized (context.told) {
                String last = null;
                for (String told : context.told) if (told.startsWith("error ")) last = told;
                return last;
            }
        }
    }

    /** What Android does to every new socket of an app that is tied to a network that is gone */
    static class Refused extends SocketImpl {
        protected void create(boolean stream) throws IOException {
            throw new SocketException("socket failed: ENONET (Machine is not on the network)");
        }
        protected void connect(String host, int port) {}
        protected void connect(InetAddress address, int port) {}
        protected void connect(SocketAddress address, int timeout) {}
        protected void bind(InetAddress host, int port) {}
        protected void listen(int backlog) {}
        protected void accept(SocketImpl s) {}
        protected java.io.InputStream getInputStream() { return null; }
        protected java.io.OutputStream getOutputStream() { return null; }
        protected int available() { return 0; }
        protected void close() {}
        protected void sendUrgentData(int data) {}
        public void setOption(int id, Object value) {}
        public Object getOption(int id) { return null; }
    }

    static void print(String name, String result) {
        System.out.println(name + ": " + result);
    }

    static String open(Phone phone) throws Exception {
        phone.context.told.clear();
        phone.listen();
        String error = phone.lastError();
        return error == null ? "open" : error;
    }

    public static void main(String[] args) throws Exception {
        try (ServerSocket free = new ServerSocket(0)) {
            port = free.getLocalPort();
        }

        Phone phone = new Phone();
        phone.context.told.clear();
        int first = phone.listen();
        try (Socket guest = new Socket("127.0.0.1", port)) {
            Thread.sleep(50);
            phone.module.close(first);
            phone.hear(first, "close");
            print("again, with a guest of the last room still connected", open(phone));
        }
        print("while another room is open", open(new Phone()));

        // The app goes away and comes back, and with it a new JavaScript side
        phone.module.invalidate();
        Thread.sleep(100);
        phone = new Phone();
        print("after the app started anew", open(phone));
        phone.module.invalidate();
        Thread.sleep(100);

        // This computer has at least one connection, which Android did not join: like a hotspot
        String[] listed = new Phone().addresses().split("\n");
        boolean isTold = true;
        for (String line : listed) isTold &= line.isEmpty() || line.matches("\\S+ (\\d+\\.){3}\\d+ shared");
        print("its addresses are told", String.valueOf(isTold));
        for (int transport : new int[] {1, 0, 4}) {
            ConnectivityManager.ONLY.joinWith(transport);
            print("joined with transport " + transport, new Phone().kindOfJoined());
        }

        phone = new Phone();
        phone.join(1); // Nobody there
        print("tied to one network", String.valueOf(ConnectivityManager.ONLY.bound != null));
        // The Wi-Fi goes away and comes back, which makes it another network
        if (ConnectivityManager.ONLY.bound != null) ServerSocket.setSocketFactory(Refused::new);
        print("after a room was not found and the Wi-Fi came back", open(phone));
        System.exit(0);
    }
}
