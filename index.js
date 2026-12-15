// App entry. The background refresh task must be defined before anything
// else loads: the phone can start the app just to run it, without any screen.
import './src/services/backgroundRefresh';
import 'expo-router/entry';
