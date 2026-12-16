package vn.edu.actvn.kmastudent;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(KmaAuthPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
