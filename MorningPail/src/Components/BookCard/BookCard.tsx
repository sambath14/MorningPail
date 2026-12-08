import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import React, { useState } from 'react';
import { Book } from '../../Screens/Utils/Types';
import { C } from '../../Screens/Utils/ColorFonts';
import { HS, MMKVStorage, MS, VS } from '../../Screens/Utils/Constants';
import {
  Download_icon,
  Red_heart,
  white_heart,
} from '../../assets/Images/ImgIndex';
import { useNavigation } from '@react-navigation/native';
import { StackNavigationProps } from '../Navigator/StackNavigator';

const BookCard = ({
  book,
  isFavourite,
}: {
  book: Book;
  isFavourite?: boolean;
}) => {
  const { navigate } = useNavigation<StackNavigationProps>();
  const [favourite, setFavourite] = useState<boolean>(isFavourite ?? false);
  console.log('book', book, book?.formats?.['image/jpeg']);

  const addRemoveFavourite = (added: boolean) => {
    let prevList: Book[] = JSON.parse(
      MMKVStorage.getString('favouries') ?? '[]',
    );
    let filterd = prevList.filter(item => item?.id !== book?.id)
    let modified = added
      ? filterd
      : [...filterd, book];
    MMKVStorage.set('favouries', JSON.stringify(modified));
    setFavourite(prev => !prev);
  };

  return (
    <TouchableOpacity
      onPress={() => navigate('bookDetails', { bookId: book?.id })}
      style={{
        borderWidth: 1,
        borderRadius: 10,
        backgroundColor: C.WHITE,
        flexDirection: 'row',
        gap: MS(10),
        alignItems: 'center',
        padding: MS(10),
      }}
    >
      <Image
        source={{ uri: book?.formats['image/jpeg'] ?? '' }}
        resizeMode="cover"
        style={{ height: VS(100), width: HS(70) }}
      />

      <View
        style={{
          flex: 1,
          alignItems: 'flex-start',
          gap: MS(10),
        }}
      >
        <Text
          style={{
            fontSize: MS(20),
            color: C.BLACK,
          }}
          numberOfLines={2}
        >
          {book.title}
        </Text>

        <Text
          style={{
            fontSize: MS(16),
            color: C.BLACK,
          }}
          numberOfLines={1}
        >
          {book.authors?.[0]?.name}
        </Text>

        <View
          style={{
            padding: MS(5),
            borderRadius: 10,
            backgroundColor: C.LIGHTBLUE,
          }}
        >
          <Text style={{ fontSize: MS(16), color: C.BLUE }}>
            {book.languages?.[0]}
          </Text>
        </View>

        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'flex-start',
            alignItems: 'center',
          }}
        >
          <Image
            source={Download_icon}
            resizeMode="contain"
            style={{ height: VS(25), width: HS(25) }}
          />
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              flex: 1,
            }}
          >
            <Text
              style={{
                fontSize: MS(15),
                color: C.BLACK,
                marginLeft: HS(10),
              }}
            >
              {book.download_count}
            </Text>
            <TouchableOpacity
              activeOpacity={0.6}
              style={{
                alignItems: 'center',
                justifyContent: 'center',
              }}
              onPress={() => {
                addRemoveFavourite(favourite);
              }}
            >
              <Image
                source={favourite ? Red_heart : white_heart}
                style={{
                  height: VS(25),
                  width: HS(25),
                  tintColor: favourite ? C.RED : C.BLACK,
                }}
                resizeMode="contain"
              />
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );
};

export default BookCard;

const styles = StyleSheet.create({});
