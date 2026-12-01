import {useCallback,useRef,useState} from 'react';
import {Text} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import Screen from '../../components/Screen';
import {ErrorMessage,LoadingIndicator,PrimaryButton,ScreenHeader,TextField} from '../../components';
import {createAccountService,validateProfile} from '../../services/accountService';
import {useAuth} from '../../context/AuthContext';
import {colors,typography} from '../../theme';
export default function EditProfileScreen({navigation}){
 const auth=useAuth(),[record,setRecord]=useState(null),[values,setValues]=useState({fullName:'',mobile:''}),[errors,setErrors]=useState({}),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');const alive=useRef(false),lock=useRef(false),version=useRef(0);
 const load=useCallback(async()=>{const current=++version.current;setLoading(true);setError('');try{const data=await createAccountService().profile(auth.session.user.id);if(current===version.current){setRecord(data);setValues({fullName:data.full_name,mobile:data.mobile});}}catch(e){if(current===version.current){setRecord(null);setError(e.message);}}finally{if(current===version.current)setLoading(false);}},[auth.session.user.id]);
 useFocusEffect(useCallback(()=>{alive.current=true;load();return()=>{alive.current=false;version.current++;};},[load]));
 async function save(){if(lock.current||!record)return;const issues=validateProfile(values);setErrors(issues);if(Object.keys(issues).length)return;lock.current=true;setBusy(true);setError('');setNotice('');try{const data=await createAccountService().update(values,record.gender);if(alive.current){setRecord(data);setValues({fullName:data.full_name,mobile:data.mobile});setNotice('Profile saved.');}}catch(e){if(alive.current)setError(e.message);}finally{lock.current=false;if(alive.current)setBusy(false);}}
 return <Screen><ScreenHeader title="Edit profile" onBack={()=>navigation.goBack()} />
  <Text style={{...typography.body,color:colors.secondaryText}}>Email: {auth.session.user.email}. Email and account role cannot be edited here.</Text>
  {loading?<LoadingIndicator label="Loading profile…" />:null}<ErrorMessage message={error} onRetry={load} />
  <TextField label="Full name" value={values.fullName} onChangeText={value=>setValues(old=>({...old,fullName:value}))} error={errors.fullName} editable={!loading&&!busy&&Boolean(record)} maxLength={100} autoCapitalize="words" />
  <TextField label="Mobile number" value={values.mobile} onChangeText={value=>setValues(old=>({...old,mobile:value}))} error={errors.mobile} editable={!loading&&!busy&&Boolean(record)} maxLength={25} keyboardType="phone-pad" />
  <PrimaryButton title="Save changes" loading={busy} disabled={loading||!record} onPress={()=>{void save();}} />
  {notice?<Text accessibilityRole="alert" style={{...typography.body,color:colors.success}}>{notice}</Text>:null}
 </Screen>;
}
